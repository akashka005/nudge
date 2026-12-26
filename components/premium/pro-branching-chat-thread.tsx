"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  GitBranch,
  Pause,
  Pencil,
  Play,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Terminal,
  User,
  X,
} from "lucide-react";
import {
  ProStateView,
  useProMotion,
} from "./_shared/motion";

export type ChatRole = "user" | "assistant";
export type BranchingChatState = "ready" | "loading" | "empty" | "error";

export interface ChatMessageNode {
  id: string;
  parentId: string | null;
  role: ChatRole;
  content: string;
  createdAt: string;
  model?: string;
  latencyMs?: number;
  stopped?: boolean;
  childrenIds: string[];
}

export interface BranchTreeState {
  nodes: Record<string, ChatMessageNode>;
  rootIds: string[];
  activeChildByParent: Record<string, number>;
}

export interface ProBranchingChatThreadProps {
  initialTree?: BranchTreeState;
  state?: BranchingChatState;
  disabled?: boolean;
  tokensPerSec?: number;
  onBranchChange?: (parentId: string, branchIndex: number) => void;
  onStreamStateChange?: (streaming: boolean) => void;
  onRetry?: () => void;
  className?: string;
}

const ROOT_KEY = "__root__";

const REGEN_RESPONSES: readonly string[] = [
  `Use an advisory transaction lock paired with an idempotency key so concurrent retries collapse cleanly:

\`\`\`sql
BEGIN;
SELECT pg_advisory_xact_lock(hashtext($1));
INSERT INTO ledger_entries (idem_key, amount_cents)
VALUES ($1, $2)
ON CONFLICT (idem_key) DO NOTHING
RETURNING id, created_at;
COMMIT;
\`\`\`

This keeps p99 lock hold under 2.4ms without serializable retry storms.`,
  `For higher write throughput across shards, partition by \`tenant_id\` and pair \`ON CONFLICT\` with a short-lived Redis lease:

\`\`\`ts
export async function commitCharge(key: string, cents: number) {
  return db.transaction(async (tx) => {
    const [row] = await tx.sql\`
      INSERT INTO charges (idem_key, cents)
      VALUES (\${key}, \${cents})
      ON CONFLICT (idem_key) DO UPDATE SET seen_at = NOW()
      RETURNING id, (xmax = 0) AS inserted
    \`;
    return { id: row.id, deduplicated: !row.inserted };
  });
}
\`\`\`

Using \`(xmax = 0)\` lets callers distinguish a fresh insert from an idempotent replay in one round trip.`,
  `If upstream webhooks can arrive out of order, guard state transitions with a monotonic \`version\` predicate instead of blind upserts:

\`\`\`sql
UPDATE subscriptions
SET status = $2, version = version + 1
WHERE id = $1 AND version = $3
RETURNING id, status, version;
\`\`\`

Zero rows returned tells the worker to re-read current state rather than regressing a finalized invoice.`,
];

function createDefaultTree(): BranchTreeState {
  return {
    rootIds: ["u1"],
    activeChildByParent: {
      [ROOT_KEY]: 0,
      u1: 0,
    },
    nodes: {
      u1: {
        id: "u1",
        parentId: null,
        role: "user",
        content:
          "How should we make Postgres billing webhooks idempotent under concurrent retries?",
        createdAt: "10:42 AM",
        childrenIds: ["a1", "a2"],
      },
      a1: {
        id: "a1",
        parentId: "u1",
        role: "assistant",
        content: REGEN_RESPONSES[0],
        createdAt: "10:42 AM",
        model: "claude-4.5-sonnet",
        latencyMs: 412,
        childrenIds: [],
      },
      a2: {
        id: "a2",
        parentId: "u1",
        role: "assistant",
        content: REGEN_RESPONSES[1],
        createdAt: "10:43 AM",
        model: "claude-4.5-sonnet",
        latencyMs: 368,
        childrenIds: [],
      },
    },
  };
}

function buildEditedPromptResponse(editedPrompt: string, variantIndex: number): string {
  const snippet = editedPrompt.trim().slice(0, 64);
  if (/cache|redis|rate|limit/i.test(editedPrompt)) {
    return `For "${snippet}", combine a sliding-window Lua script with a deterministic key namespace:

\`\`\`ts
const allowed = await redis.eval(SLIDING_WINDOW_LUA, [
  \`rl:\${tenantId}:\${route}\`,
], [nowMs, 60_000, maxReq]);
\`\`\`

Atomic Lua execution prevents race conditions across edge workers while holding memory flat.`;
  }
  if (/stream|sse|socket|token/i.test(editedPrompt)) {
    return `For "${snippet}", emit monotonic event IDs so reconnecting clients resume cleanly via \`Last-Event-ID\`:

\`\`\`ts
export function formatEvent(id: number, chunk: string) {
  return \`id: \${id}\\ndata: \${JSON.stringify({ chunk })}\\n\\n\`;
}
\`\`\`

Pair with an \`AbortSignal\` listener to release upstream model streams the instant the socket closes.`;
  }
  return REGEN_RESPONSES[variantIndex % REGEN_RESPONSES.length];
}

interface ContentSegment {
  type: "text" | "code";
  lang?: string;
  body: string;
}

function parseMessageSegments(raw: string): ContentSegment[] {
  const segments: ContentSegment[] = [];
  const fenceRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)(?:```|$)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = fenceRegex.exec(raw);

  while (match !== null) {
    if (match.index > lastIndex) {
      const textPart = raw.slice(lastIndex, match.index).trim();
      if (textPart) {
        segments.push({ type: "text", body: textPart });
      }
    }
    segments.push({
      type: "code",
      lang: match[1] || "code",
      body: match[2].replace(/\n$/, ""),
    });
    lastIndex = fenceRegex.lastIndex;
    match = fenceRegex.exec(raw);
  }

  if (lastIndex < raw.length) {
    const tail = raw.slice(lastIndex).trim();
    if (tail) {
      segments.push({ type: "text", body: tail });
    }
  }

  if (segments.length === 0 && raw.length > 0) {
    segments.push({ type: "text", body: raw });
  }
  return segments;
}

function renderInlineCode(text: string) {
  const parts = text.split(/(`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded border border-[var(--border)] bg-[var(--surface-3)] px-1 py-0.5 font-mono text-[10.5px] text-[var(--fg)]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function copyTextSafe(text: string): void {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    void navigator.clipboard.writeText(text).catch(() => {
      /* Clipboard permission declined; visual feedback still confirms attempt. */
    });
  }
}

export function ProBranchingChatThread({
  initialTree,
  state = "ready",
  disabled = false,
  tokensPerSec = 42,
  onBranchChange,
  onStreamStateChange,
  onRetry,
  className = "",
}: ProBranchingChatThreadProps) {
  const { spring, reduced } = useProMotion();
  const [internalState, setInternalState] = useState<BranchingChatState | null>(
    null,
  );
  const effectiveState = internalState ?? state;

  const [tree, setTree] = useState<BranchTreeState>(() =>
    initialTree ? initialTree : createDefaultTree(),
  );

  // Streaming state machine
  const [streamNodeId, setStreamNodeId] = useState<string | null>(null);
  const [streamPaused, setStreamPaused] = useState(false);
  const [streamTargetText, setStreamTargetText] = useState("");
  const [streamCursor, setStreamCursor] = useState(0);

  // Editing user node state
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState("");

  // Copy feedback state
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const idCounterRef = useRef(10);
  const variantCounterRef = useRef(2);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const isStreaming = streamNodeId !== null;
  const isActivelyStreaming = isStreaming && !streamPaused && !disabled;

  // Cleanup copy feedback timer on unmount
  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Notify parent when streaming toggles
  useEffect(() => {
    onStreamStateChange?.(isActivelyStreaming);
  }, [isActivelyStreaming, onStreamStateChange]);

  // Token-by-token streaming interval
  useEffect(() => {
    if (!isActivelyStreaming || !streamNodeId) return;
    const intervalMs = Math.max(16, Math.round(1000 / Math.max(8, tokensPerSec)));
    const charsPerTick = reduced ? 24 : 4;

    const timer = window.setInterval(() => {
      setStreamCursor((prev) => {
        const next = Math.min(streamTargetText.length, prev + charsPerTick);
        const slice = streamTargetText.slice(0, next);
        setTree((curr) => {
          const existing = curr.nodes[streamNodeId];
          if (!existing) return curr;
          return {
            ...curr,
            nodes: {
              ...curr.nodes,
              [streamNodeId]: {
                ...existing,
                content: slice,
              },
            },
          };
        });
        if (next >= streamTargetText.length) {
          setStreamNodeId(null);
          setStreamPaused(false);
          setStreamTargetText("");
        }
        return next;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [
    isActivelyStreaming,
    streamNodeId,
    streamTargetText,
    tokensPerSec,
    reduced,
  ]);

  // Resolve the linear thread from active branch selections
  const activeThread = useMemo(() => {
    const path: {
      node: ChatMessageNode;
      parentKey: string;
      siblingIndex: number;
      siblingCount: number;
    }[] = [];

    if (tree.rootIds.length === 0) return path;
    const rootIdx = Math.min(
      tree.activeChildByParent[ROOT_KEY] ?? 0,
      tree.rootIds.length - 1,
    );
    let currentId: string | undefined = tree.rootIds[rootIdx];
    let parentKey = ROOT_KEY;
    let siblings = tree.rootIds;
    let siblingIdx = rootIdx;

    let guard = 0;
    while (currentId && guard < 32) {
      guard += 1;
      const node: ChatMessageNode | undefined = tree.nodes[currentId];
      if (!node) break;
      path.push({
        node,
        parentKey,
        siblingIndex: siblingIdx,
        siblingCount: siblings.length,
      });

      if (node.childrenIds.length === 0) break;
      const nextIdx = Math.min(
        tree.activeChildByParent[node.id] ?? 0,
        node.childrenIds.length - 1,
      );
      parentKey = node.id;
      siblings = node.childrenIds;
      siblingIdx = nextIdx;
      currentId = node.childrenIds[nextIdx];
    }
    return path;
  }, [tree]);

  const totalBranches = useMemo(() => {
    return Object.values(tree.nodes).filter((n) => n.role === "assistant").length;
  }, [tree.nodes]);

  const stopStream = useCallback(() => {
    if (!streamNodeId) return;
    const targetId = streamNodeId;
    setTree((curr) => {
      const node = curr.nodes[targetId];
      if (!node) return curr;
      return {
        ...curr,
        nodes: {
          ...curr.nodes,
          [targetId]: {
            ...node,
            stopped: true,
          },
        },
      };
    });
    setStreamNodeId(null);
    setStreamPaused(false);
    setStreamTargetText("");
    setStreamCursor(0);
  }, [streamNodeId]);

  const startAssistantStream = useCallback(
    (parentUserId: string, fullResponse: string) => {
      idCounterRef.current += 1;
      const newId = `a_${idCounterRef.current}`;
      const latencyMs = 280 + ((idCounterRef.current * 47) % 210);

      setTree((curr) => {
        const parent = curr.nodes[parentUserId];
        if (!parent) return curr;
        const nextChildren = [...parent.childrenIds, newId];
        const nextBranchIndex = nextChildren.length - 1;
        return {
          ...curr,
          nodes: {
            ...curr.nodes,
            [parentUserId]: {
              ...parent,
              childrenIds: nextChildren,
            },
            [newId]: {
              id: newId,
              parentId: parentUserId,
              role: "assistant",
              content: "",
              createdAt: "Just now",
              model: "claude-4.5-sonnet",
              latencyMs,
              childrenIds: [],
            },
          },
          activeChildByParent: {
            ...curr.activeChildByParent,
            [parentUserId]: nextBranchIndex,
          },
        };
      });

      setStreamNodeId(newId);
      setStreamTargetText(fullResponse);
      setStreamCursor(0);
      setStreamPaused(false);
    },
    [],
  );

  const handleRegenerate = useCallback(
    (parentUserId: string) => {
      if (disabled) return;
      if (streamNodeId) stopStream();
      variantCounterRef.current += 1;
      const userNode = tree.nodes[parentUserId];
      const nextText = userNode
        ? buildEditedPromptResponse(userNode.content, variantCounterRef.current)
        : REGEN_RESPONSES[variantCounterRef.current % REGEN_RESPONSES.length];
      startAssistantStream(parentUserId, nextText);
      const nextCount = (userNode?.childrenIds.length ?? 0);
      onBranchChange?.(parentUserId, nextCount);
    },
    [disabled, streamNodeId, stopStream, tree.nodes, startAssistantStream, onBranchChange],
  );

  const handleTogglePlayPause = useCallback(() => {
    if (disabled) return;
    if (isStreaming) {
      setStreamPaused((p) => !p);
      return;
    }
    const lastUser = [...activeThread]
      .reverse()
      .find((entry) => entry.node.role === "user");
    if (lastUser) {
      handleRegenerate(lastUser.node.id);
    }
  }, [disabled, isStreaming, activeThread, handleRegenerate]);

  const handleSwitchBranch = useCallback(
    (parentKey: string, delta: -1 | 1, maxCount: number) => {
      if (disabled) return;
      if (streamNodeId) stopStream();
      setEditingNodeId(null);
      setTree((curr) => {
        const currentIdx = curr.activeChildByParent[parentKey] ?? 0;
        const nextIdx = (currentIdx + delta + maxCount) % maxCount;
        onBranchChange?.(parentKey, nextIdx);
        return {
          ...curr,
          activeChildByParent: {
            ...curr.activeChildByParent,
            [parentKey]: nextIdx,
          },
        };
      });
    },
    [disabled, streamNodeId, stopStream, onBranchChange],
  );

  const handleStartEdit = useCallback(
    (node: ChatMessageNode) => {
      if (disabled) return;
      if (streamNodeId) stopStream();
      setEditingNodeId(node.id);
      setEditDraft(node.content);
    },
    [disabled, streamNodeId, stopStream],
  );

  const handleSaveFork = useCallback(
    (sourceNode: ChatMessageNode) => {
      if (disabled) return;
      const trimmed = editDraft.trim();
      if (!trimmed) return;
      if (trimmed === sourceNode.content) {
        setEditingNodeId(null);
        return;
      }

      idCounterRef.current += 1;
      const forkedUserId = `u_${idCounterRef.current}`;
      variantCounterRef.current += 1;
      const responseText = buildEditedPromptResponse(
        trimmed,
        variantCounterRef.current,
      );

      setTree((curr) => {
        const parentKey = sourceNode.parentId ?? ROOT_KEY;
        if (sourceNode.parentId === null) {
          const nextRoots = [...curr.rootIds, forkedUserId];
          const nextIdx = nextRoots.length - 1;
          return {
            ...curr,
            rootIds: nextRoots,
            nodes: {
              ...curr.nodes,
              [forkedUserId]: {
                id: forkedUserId,
                parentId: null,
                role: "user",
                content: trimmed,
                createdAt: "Just now",
                childrenIds: [],
              },
            },
            activeChildByParent: {
              ...curr.activeChildByParent,
              [parentKey]: nextIdx,
            },
          };
        }

        const parent = curr.nodes[sourceNode.parentId];
        if (!parent) return curr;
        const nextChildren = [...parent.childrenIds, forkedUserId];
        return {
          ...curr,
          nodes: {
            ...curr.nodes,
            [parent.id]: {
              ...parent,
              childrenIds: nextChildren,
            },
            [forkedUserId]: {
              id: forkedUserId,
              parentId: parent.id,
              role: "user",
              content: trimmed,
              createdAt: "Just now",
              childrenIds: [],
            },
          },
          activeChildByParent: {
            ...curr.activeChildByParent,
            [parent.id]: nextChildren.length - 1,
          },
        };
      });

      setEditingNodeId(null);
      setEditDraft("");
      onBranchChange?.(sourceNode.parentId ?? ROOT_KEY, 1);
      // Stream a tailored assistant reply on the newly forked user branch
      startAssistantStream(forkedUserId, responseText);
    },
    [disabled, editDraft, onBranchChange, startAssistantStream],
  );

  const handleEditKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>, node: ChatMessageNode) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setEditingNodeId(null);
      } else if (e.key === "Enter" && (e.metaKey || e.ctrlKey || !e.shiftKey)) {
        e.preventDefault();
        handleSaveFork(node);
      }
    },
    [handleSaveFork],
  );

  const handleCopy = useCallback((key: string, text: string) => {
    copyTextSafe(text);
    setCopiedKey(key);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedKey(null), 1600);
  }, []);

  const handleRetryInternal = useCallback(() => {
    if (onRetry) {
      onRetry();
    } else {
      setInternalState("ready");
    }
  }, [onRetry]);

  const progressPct =
    isStreaming && streamTargetText.length > 0
      ? Math.round((streamCursor / streamTargetText.length) * 100)
      : 0;

  return (
    <section
      aria-label="Branching streaming chat thread"
      data-disabled={disabled ? "true" : undefined}
      className={`@container flex h-full w-full max-w-full flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      {/* Compact Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface-3)]"
            style={{ color: "color-mix(in srgb, var(--accent) 82%, var(--fg))" }}
          >
            <GitBranch size={11} />
          </span>
          <span className="truncate text-[11.5px] font-semibold tracking-tight text-[var(--fg)]">
            Branch Thread
          </span>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--muted)]">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                isActivelyStreaming ? "animate-pulse" : ""
              }`}
              style={{
                background: isActivelyStreaming
                  ? "var(--accent)"
                  : streamPaused
                    ? "#d97706"
                    : "#10b981",
              }}
            />
            {isActivelyStreaming
              ? `${tokensPerSec} tok/s`
              : streamPaused
                ? `Paused ${progressPct}%`
                : `${totalBranches} branches`}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            disabled={disabled || effectiveState !== "ready"}
            onClick={handleTogglePlayPause}
            aria-label={
              isStreaming
                ? streamPaused
                  ? "Resume streaming response"
                  : "Pause streaming response"
                : "Stream a new regenerated branch"
            }
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[10.5px] font-medium text-[var(--fg)] transition hover:border-[var(--border-hi)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isActivelyStreaming ? (
              <>
                <Pause size={10} />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play size={10} />
                <span>{isStreaming ? "Resume" : "Stream"}</span>
              </>
            )}
          </button>

          {isStreaming && (
            <button
              type="button"
              disabled={disabled}
              onClick={stopStream}
              aria-label="Stop streaming response"
              className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-medium transition disabled:cursor-not-allowed disabled:opacity-45"
              style={{
                borderColor: "color-mix(in srgb, #ef4444 35%, transparent)",
                background: "color-mix(in srgb, #ef4444 12%, transparent)",
                color: "color-mix(in srgb, #ef4444 74%, var(--fg))",
              }}
            >
              <Square size={9} />
              <span>Stop</span>
            </button>
          )}
        </div>
      </header>

      {/* Body / State Switch */}
      {effectiveState !== "ready" ? (
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <ProStateView
            kind={effectiveState}
            title={
              effectiveState === "loading"
                ? "Hydrating conversation tree"
                : effectiveState === "empty"
                  ? "No branches yet"
                  : "Stream disconnected"
            }
            detail={
              effectiveState === "empty"
                ? "Start a prompt to branch and compare model completions."
                : effectiveState === "error"
                  ? "Upstream token stream dropped mid-turn. Retry to resume from last checkpoint."
                  : undefined
            }
            onRetry={
              effectiveState === "error" || effectiveState === "empty"
                ? handleRetryInternal
                : undefined
            }
          />
        </div>
      ) : (
        <div
          ref={scrollRef}
          role="log"
          aria-live="polite"
          aria-relevant="additions text"
          className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-3 py-2.5"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {activeThread.map(
              ({ node, parentKey, siblingIndex, siblingCount }) => {
                const isUser = node.role === "user";
                const isEditing = editingNodeId === node.id;
                const isThisStreaming = streamNodeId === node.id;
                const segments = isUser
                  ? []
                  : parseMessageSegments(node.content);

                return (
                  <motion.article
                    key={node.id}
                    layout={!reduced}
                    initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                    transition={spring}
                    aria-label={`${isUser ? "User" : "Assistant"} message`}
                    className={`rounded-xl border px-2.5 py-2 ${
                      isUser
                        ? "border-[var(--border)] bg-[var(--surface-2)]"
                        : "border-[var(--border)] bg-[var(--canvas)]/55"
                    }`}
                  >
                    {/* Message Meta + Branch Switcher */}
                    <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface-3)]"
                          style={{
                            color: isUser
                              ? "var(--fg-2)"
                              : "color-mix(in srgb, var(--accent) 85%, var(--fg))",
                          }}
                        >
                          {isUser ? <User size={10} /> : <Sparkles size={10} />}
                        </span>
                        <span className="truncate text-[11px] font-semibold text-[var(--fg)]">
                          {isUser ? "You" : (node.model ?? "Assistant")}
                        </span>
                        {!isUser && node.latencyMs !== undefined && (
                          <span className="font-mono text-[10px] text-[var(--muted)]">
                            {node.latencyMs}ms
                          </span>
                        )}
                        {node.stopped && (
                          <span
                            className="rounded px-1 py-0.5 font-mono text-[9.5px] font-medium"
                            style={{
                              background:
                                "color-mix(in srgb, #d97706 16%, transparent)",
                              color:
                                "color-mix(in srgb, #d97706 72%, var(--fg))",
                            }}
                          >
                            stopped
                          </span>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        {/* Sibling Branch Switcher < 1 / 2 > */}
                        {siblingCount > 1 && (
                          <div
                            role="group"
                            aria-label="Branch version switcher"
                            className="inline-flex items-center gap-0.5 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1 py-0.5 font-mono text-[10px] text-[var(--fg-2)]"
                          >
                            <button
                              type="button"
                              disabled={disabled}
                              onClick={() =>
                                handleSwitchBranch(parentKey, -1, siblingCount)
                              }
                              aria-label="Previous branch"
                              className="rounded p-0.5 text-[var(--muted)] transition hover:bg-[var(--surface-3)] hover:text-[var(--fg)] disabled:opacity-40"
                            >
                              <ChevronLeft size={10} />
                            </button>
                            <span className="px-0.5 tabular-nums">
                              {siblingIndex + 1} / {siblingCount}
                            </span>
                            <button
                              type="button"
                              disabled={disabled}
                              onClick={() =>
                                handleSwitchBranch(parentKey, 1, siblingCount)
                              }
                              aria-label="Next branch"
                              className="rounded p-0.5 text-[var(--muted)] transition hover:bg-[var(--surface-3)] hover:text-[var(--fg)] disabled:opacity-40"
                            >
                              <ChevronRight size={10} />
                            </button>
                          </div>
                        )}

                        {isUser && !isEditing && (
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => handleStartEdit(node)}
                            aria-label="Edit message and fork new branch"
                            className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--muted)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:opacity-40"
                          >
                            <Pencil size={9} />
                            <span>Fork</span>
                          </button>
                        )}

                        {!isUser && node.parentId && (
                          <>
                            <button
                              type="button"
                              disabled={disabled}
                              onClick={() =>
                                handleCopy(`msg-${node.id}`, node.content)
                              }
                              aria-label="Copy assistant response"
                              className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--muted)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:opacity-40"
                            >
                              {copiedKey === `msg-${node.id}` ? (
                                <>
                                  <Check
                                    size={9}
                                    style={{
                                      color:
                                        "color-mix(in srgb, #10b981 74%, var(--fg))",
                                    }}
                                  />
                                  <span
                                    style={{
                                      color:
                                        "color-mix(in srgb, #10b981 74%, var(--fg))",
                                    }}
                                  >
                                    Copied
                                  </span>
                                </>
                              ) : (
                                <>
                                  <Copy size={9} />
                                  <span className="hidden @xs:inline">Copy</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              disabled={disabled}
                              onClick={() =>
                                node.parentId && handleRegenerate(node.parentId)
                              }
                              aria-label="Regenerate into new sibling branch"
                              className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:opacity-40"
                            >
                              <RefreshCw
                                size={9}
                                className={
                                  isThisStreaming && !streamPaused
                                    ? "animate-spin"
                                    : ""
                                }
                              />
                              <span>Regen</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Message Body */}
                    {isUser ? (
                      isEditing ? (
                        <div className="space-y-1.5">
                          <textarea
                            aria-label="Edit prompt to create a new branch"
                            value={editDraft}
                            onChange={(e) => setEditDraft(e.target.value)}
                            onKeyDown={(e) => handleEditKeyDown(e, node)}
                            rows={2}
                            autoFocus
                            className="w-full resize-none rounded-lg border border-[var(--border-hi)] bg-[var(--surface)] px-2 py-1.5 text-[11.5px] leading-relaxed text-[var(--fg)] focus:outline-none"
                          />
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] text-[var(--muted)]">
                              Enter forks a sibling prompt
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setEditingNodeId(null)}
                                className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--muted)] hover:text-[var(--fg)]"
                              >
                                <X size={9} />
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveFork(node)}
                                className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold"
                                style={{
                                  background: "var(--accent)",
                                  color: "var(--accent-fg)",
                                }}
                              >
                                <Send size={9} />
                                Save &amp; Fork
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <p className="text-[12px] leading-relaxed text-[var(--fg)]">
                          {node.content}
                        </p>
                      )
                    ) : (
                      <div className="space-y-2 text-[11.5px] leading-relaxed text-[var(--fg-2)]">
                        {segments.map((seg, sIdx) =>
                          seg.type === "code" ? (
                            <div
                              key={sIdx}
                              className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface-2)]"
                            >
                              <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-3)]/70 px-2 py-1">
                                <span className="inline-flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-wider text-[var(--muted)]">
                                  <Terminal size={9} />
                                  {seg.lang}
                                </span>
                                <button
                                  type="button"
                                  disabled={disabled}
                                  onClick={() =>
                                    handleCopy(
                                      `code-${node.id}-${sIdx}`,
                                      seg.body,
                                    )
                                  }
                                  aria-label={`Copy ${seg.lang} code block`}
                                  className="inline-flex items-center gap-1 rounded px-1 py-0.5 font-mono text-[9.5px] text-[var(--muted)] transition hover:bg-[var(--surface)] hover:text-[var(--fg)]"
                                >
                                  {copiedKey === `code-${node.id}-${sIdx}` ? (
                                    <Check
                                      size={9}
                                      style={{
                                        color:
                                          "color-mix(in srgb, #10b981 74%, var(--fg))",
                                      }}
                                    />
                                  ) : (
                                    <Copy size={9} />
                                  )}
                                  <span>
                                    {copiedKey === `code-${node.id}-${sIdx}`
                                      ? "Copied"
                                      : "Copy"}
                                  </span>
                                </button>
                              </div>
                              <pre className="overflow-x-auto p-2 font-mono text-[10.5px] leading-[1.45] text-[var(--fg)]">
                                <code>{seg.body}</code>
                              </pre>
                            </div>
                          ) : (
                            <p key={sIdx}>{renderInlineCode(seg.body)}</p>
                          ),
                        )}
                        {isThisStreaming && (
                          <span
                            aria-hidden="true"
                            className={`inline-block h-3 w-1.5 align-middle ${
                              streamPaused ? "opacity-40" : "animate-pulse"
                            }`}
                            style={{ background: "var(--accent)" }}
                          />
                        )}
                      </div>
                    )}
                  </motion.article>
                );
              },
            )}
          </AnimatePresence>
        </div>
      )}

      {/* Subtle Footer Bar */}
      <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-2)]/50 px-3 py-1.5 text-[10px] text-[var(--muted)]">
        <span className="truncate">
          Edit user turn to fork &middot; Regen spawns sibling branch
        </span>
        <span className="shrink-0 font-mono tabular-nums text-[var(--fg-2)]">
          Depth {activeThread.length}
        </span>
      </footer>
    </section>
  );
}

export default ProBranchingChatThread;
