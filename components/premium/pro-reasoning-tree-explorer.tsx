"use client";

import {
  useCallback,
  useMemo,
  useRef,
  type KeyboardEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  CheckCircle2,
  ChevronRight,
  Clock,
  Coins,
  Eye,
  EyeOff,
  GitBranch,
  Scissors,
  Sparkles,
  UnfoldHorizontal,
  FoldHorizontal,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type ThoughtBranchStatus = "chosen" | "pruned" | "active";

export interface ThoughtNode {
  id: string;
  label: string;
  summary: string;
  status: ThoughtBranchStatus;
  confidence: number;
  entropy: number;
  tokens: number;
  durationMs: number;
  pruneReason?: string;
  children?: ThoughtNode[];
}

export interface ProReasoningTreeExplorerProps {
  title?: string;
  subtitle?: string;
  nodes?: ThoughtNode[];
  showPruned?: boolean;
  defaultShowPruned?: boolean;
  onShowPrunedChange?: (show: boolean) => void;
  selectedId?: string;
  defaultSelectedId?: string;
  onSelectNode?: (node: ThoughtNode) => void;
  expandedIds?: string[];
  defaultExpandedIds?: string[];
  onExpandedIdsChange?: (ids: string[]) => void;
  state?: "ready" | "loading" | "empty" | "error";
  onRetry?: () => void;
  disabled?: boolean;
  className?: string;
}

const DEFAULT_NODES: ThoughtNode[] = [
  {
    id: "n-root",
    label: "Diagnose checkout p99 latency regression (2.4s → 6.8s)",
    summary:
      "Correlated trace waterfall across API gateway, Redis session store, and primary Postgres writer over the last 35 minutes.",
    status: "chosen",
    confidence: 96,
    entropy: 0.14,
    tokens: 118,
    durationMs: 142,
    children: [
      {
        id: "n-cache",
        label: "Hypothesis A: Session cache eviction storm",
        summary:
          "Checked Redis keyspace eviction rate and tail get latency across all 6 shards.",
        status: "pruned",
        confidence: 31,
        entropy: 0.84,
        tokens: 214,
        durationMs: 280,
        pruneReason: "Hit ratio steady at 99.2%; p99 Redis GET remains 1.4ms.",
        children: [
          {
            id: "n-cache-oom",
            label: "Inspect allocator fragmentation on shard-03",
            summary:
              "Sampled mem_fragmentation_ratio and active defrag metrics.",
            status: "pruned",
            confidence: 22,
            entropy: 0.91,
            tokens: 94,
            durationMs: 110,
            pruneReason: "Zero OOM events and 38% headroom available.",
          },
        ],
      },
      {
        id: "n-locks",
        label: "Hypothesis B: Row-lock contention on inventory_holds",
        summary:
          "Span db.query wait time rose 4.9× exclusively during flash-sale SKU reservation bursts.",
        status: "chosen",
        confidence: 92,
        entropy: 0.21,
        tokens: 286,
        durationMs: 318,
        children: [
          {
            id: "n-locks-idx",
            label: "Verify missing composite index on (sku_id, expires_at)",
            summary:
              "Ran EXPLAIN (ANALYZE, BUFFERS) on the hot reservation lookup query.",
            status: "pruned",
            confidence: 44,
            entropy: 0.72,
            tokens: 162,
            durationMs: 195,
            pruneReason:
              "Index-only scan already active; execution time is 0.4ms without lock wait.",
          },
          {
            id: "n-locks-pg",
            label: "Trace SELECT … FOR UPDATE wait queue in pg_locks",
            summary:
              "Detected 47 concurrent transactions serialized on identical hot-SKU rows awaiting commit flush.",
            status: "chosen",
            confidence: 95,
            entropy: 0.16,
            tokens: 340,
            durationMs: 412,
            children: [
              {
                id: "n-locks-fix",
                label: "Synthesize patch: FOR UPDATE SKIP LOCKED + bucketed holds",
                summary:
                  "Partition hold rows across 8 deterministic SKU shards and use SKIP LOCKED to eliminate head-of-line blocking.",
                status: "active",
                confidence: 98,
                entropy: 0.08,
                tokens: 245,
                durationMs: 264,
              },
            ],
          },
        ],
      },
      {
        id: "n-psp",
        label: "Hypothesis C: Upstream payment PSP TLS handshake stall",
        summary:
          "Compared external webhook round-trip histogram against checkout API latency curve.",
        status: "pruned",
        confidence: 18,
        entropy: 0.89,
        tokens: 130,
        durationMs: 160,
        pruneReason: "No payment-gateway deploy or external latency shift in 48h.",
      },
    ],
  },
];

interface FlatRow {
  node: ThoughtNode;
  depth: number;
  parentId: string | null;
  visibleChildIds: string[];
}

function collectExpandableIds(list: ThoughtNode[]): string[] {
  const acc: string[] = [];
  const visit = (items: ThoughtNode[]) => {
    for (const item of items) {
      if (item.children && item.children.length > 0) {
        acc.push(item.id);
        visit(item.children);
      }
    }
  };
  visit(list);
  return acc;
}

function flattenVisibleTree(
  nodes: ThoughtNode[],
  expandedSet: Set<string>,
  showPruned: boolean,
  depth = 0,
  parentId: string | null = null,
): FlatRow[] {
  const rows: FlatRow[] = [];
  for (const node of nodes) {
    if (!showPruned && node.status === "pruned") continue;
    const visibleChildren = (node.children ?? []).filter(
      (child) => showPruned || child.status !== "pruned",
    );
    rows.push({
      node,
      depth,
      parentId,
      visibleChildIds: visibleChildren.map((c) => c.id),
    });
    if (visibleChildren.length > 0 && expandedSet.has(node.id)) {
      rows.push(
        ...flattenVisibleTree(
          visibleChildren,
          expandedSet,
          showPruned,
          depth + 1,
          node.id,
        ),
      );
    }
  }
  return rows;
}

function computeTreeStats(nodes: ThoughtNode[]) {
  let chosenTokens = 0;
  let prunedTokens = 0;
  let chosenCount = 0;
  let prunedCount = 0;
  const walk = (list: ThoughtNode[]) => {
    for (const n of list) {
      if (n.status === "pruned") {
        prunedTokens += n.tokens;
        prunedCount += 1;
      } else {
        chosenTokens += n.tokens;
        chosenCount += 1;
      }
      if (n.children) walk(n.children);
    }
  };
  walk(nodes);
  return { chosenTokens, prunedTokens, chosenCount, prunedCount };
}

function getEntropyTint(entropy: number, status: ThoughtBranchStatus): string {
  if (status === "pruned") return "color-mix(in srgb, #e11d48 64%, var(--fg))";
  if (entropy <= 0.25) return "color-mix(in srgb, #10b981 66%, var(--fg))";
  if (entropy <= 0.55) return "color-mix(in srgb, #d97706 68%, var(--fg))";
  return "color-mix(in srgb, #e11d48 68%, var(--fg))";
}

function getEntropyBarColor(entropy: number, status: ThoughtBranchStatus): string {
  if (status === "pruned") return "#e11d48";
  if (entropy <= 0.25) return "#10b981";
  if (entropy <= 0.55) return "#d97706";
  return "#e11d48";
}

export default function ProReasoningTreeExplorer({
  title = "Reasoning Tree Explorer",
  subtitle = "Beam search · Tree-of-Thoughts trace",
  nodes = DEFAULT_NODES,
  showPruned,
  defaultShowPruned = true,
  onShowPrunedChange,
  selectedId,
  defaultSelectedId = "n-locks-pg",
  onSelectNode,
  expandedIds,
  defaultExpandedIds = ["n-root", "n-locks", "n-locks-pg"],
  onExpandedIdsChange,
  state = "ready",
  onRetry,
  disabled = false,
  className = "",
}: ProReasoningTreeExplorerProps) {
  const { spring, snappy, reduced } = useProMotion();
  const itemRefs = useRef<Map<string, HTMLDivElement>>(new Map());

  const [isShowingPruned, setIsShowingPruned] = useControllable<boolean>(
    showPruned,
    defaultShowPruned,
    onShowPrunedChange,
  );

  const [expanded, setExpanded] = useControllable<string[]>(
    expandedIds,
    defaultExpandedIds,
    onExpandedIdsChange,
  );

  const nodeLookup = useMemo(() => {
    const map = new Map<string, ThoughtNode>();
    const walk = (list: ThoughtNode[]) => {
      for (const n of list) {
        map.set(n.id, n);
        if (n.children) walk(n.children);
      }
    };
    walk(nodes);
    return map;
  }, [nodes]);

  const handleSelectedIdChange = useCallback(
    (nextId: string) => {
      const found = nodeLookup.get(nextId);
      if (found) onSelectNode?.(found);
    },
    [nodeLookup, onSelectNode],
  );

  const [activeNodeId, setActiveNodeId] = useControllable<string>(
    selectedId,
    defaultSelectedId,
    handleSelectedIdChange,
  );

  const expandedSet = useMemo(() => new Set(expanded), [expanded]);

  const visibleRows = useMemo(
    () => flattenVisibleTree(nodes, expandedSet, isShowingPruned),
    [nodes, expandedSet, isShowingPruned],
  );

  const stats = useMemo(() => computeTreeStats(nodes), [nodes]);
  const allExpandableIds = useMemo(() => collectExpandableIds(nodes), [nodes]);

  // If currently selected node is hidden (e.g., pruned toggled off), fall back cleanly to first visible row
  const effectiveSelectedId = useMemo(() => {
    if (visibleRows.some((r) => r.node.id === activeNodeId)) {
      return activeNodeId;
    }
    return visibleRows[0]?.node.id ?? "";
  }, [activeNodeId, visibleRows]);

  const selectedNode = nodeLookup.get(effectiveSelectedId) ?? null;

  const focusRowById = useCallback(
    (id: string) => {
      setActiveNodeId(id);
      requestAnimationFrame(() => {
        itemRefs.current.get(id)?.focus();
      });
    },
    [setActiveNodeId],
  );

  const toggleExpand = useCallback(
    (id: string) => {
      if (disabled) return;
      setExpanded((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
      );
    },
    [disabled, setExpanded],
  );

  const handleRowKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>, rowIndex: number) => {
      if (disabled) return;
      const row = visibleRows[rowIndex];
      if (!row) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        const next = visibleRows[Math.min(rowIndex + 1, visibleRows.length - 1)];
        if (next) focusRowById(next.node.id);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const prev = visibleRows[Math.max(rowIndex - 1, 0)];
        if (prev) focusRowById(prev.node.id);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (row.visibleChildIds.length > 0) {
          if (!expandedSet.has(row.node.id)) {
            setExpanded((prev) =>
              prev.includes(row.node.id) ? prev : [...prev, row.node.id],
            );
          } else {
            focusRowById(row.visibleChildIds[0]);
          }
        }
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (row.visibleChildIds.length > 0 && expandedSet.has(row.node.id)) {
          setExpanded((prev) => prev.filter((id) => id !== row.node.id));
        } else if (row.parentId) {
          focusRowById(row.parentId);
        }
      } else if (e.key === "Home") {
        e.preventDefault();
        if (visibleRows[0]) focusRowById(visibleRows[0].node.id);
      } else if (e.key === "End") {
        e.preventDefault();
        const last = visibleRows[visibleRows.length - 1];
        if (last) focusRowById(last.node.id);
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        setActiveNodeId(row.node.id);
        if (row.visibleChildIds.length > 0) {
          toggleExpand(row.node.id);
        }
      }
    },
    [
      disabled,
      expandedSet,
      focusRowById,
      setActiveNodeId,
      setExpanded,
      toggleExpand,
      visibleRows,
    ],
  );

  if (state !== "ready") {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Expanding reasoning branches…"
              : state === "error"
                ? "Thought trace stream interrupted"
                : "No reasoning steps recorded"
          }
          detail={
            state === "error"
              ? "The agent checkpoint could not be deserialized into a reasoning tree."
              : state === "empty"
                ? "Run a chain-of-thought step to populate chosen and pruned branches."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const allExpanded = allExpandableIds.every((id) => expandedSet.has(id));

  return (
    <ProShell
      className={`@container flex h-full max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      {/* Header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--accent-soft)] text-[var(--accent)]">
            <GitBranch size={13} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
              {title}
            </h3>
            <p className="truncate text-[10.5px] text-[var(--muted)]">
              {subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Expand / Collapse all */}
          <button
            type="button"
            disabled={disabled}
            aria-label={allExpanded ? "Collapse all branches" : "Expand all branches"}
            title={allExpanded ? "Collapse all" : "Expand all"}
            onClick={() =>
              setExpanded(allExpanded ? [] : allExpandableIds)
            }
            className="inline-flex h-6 w-6 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] transition-colors hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed"
          >
            {allExpanded ? (
              <FoldHorizontal size={12} aria-hidden="true" />
            ) : (
              <UnfoldHorizontal size={12} aria-hidden="true" />
            )}
          </button>

          {/* Show Pruned Branches Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={isShowingPruned}
            disabled={disabled}
            onClick={() => setIsShowingPruned((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-medium transition-colors ${
              isShowingPruned
                ? "border-[var(--border-hi)] bg-[var(--surface-3)] text-[var(--fg)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--border-hi)]"
            } disabled:cursor-not-allowed`}
          >
            {isShowingPruned ? (
              <Eye size={11} aria-hidden="true" />
            ) : (
              <EyeOff size={11} aria-hidden="true" />
            )}
            <span>Pruned ({stats.prunedCount})</span>
          </button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-[10.5px]">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center gap-1 text-[var(--fg-2)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
            <strong className="font-semibold tabular-nums">
              {stats.chosenCount}
            </strong>{" "}
            chosen
            <span className="font-mono text-[10px] text-[var(--muted)]">
              ({stats.chosenTokens.toLocaleString()} tok)
            </span>
          </span>
          <span className="inline-flex items-center gap-1 text-[var(--muted)]">
            <Scissors size={10} aria-hidden="true" />
            <strong className="font-semibold tabular-nums">
              {stats.prunedCount}
            </strong>{" "}
            pruned
            <span className="font-mono text-[10px] text-[var(--muted-2)]">
              ({stats.prunedTokens.toLocaleString()} tok)
            </span>
          </span>
        </div>
        <span className="hidden font-mono text-[9.5px] text-[var(--muted-2)] @[460px]:inline">
          ↑↓ navigate · ←→ fold
        </span>
      </div>

      {/* Tree Canvas */}
      <div
        role="tree"
        aria-label={title}
        className="min-h-0 flex-1 overflow-y-auto px-2 py-2"
      >
        <div className="flex flex-col gap-1">
          <AnimatePresence initial={false}>
            {visibleRows.map((row, idx) => {
              const { node, depth, visibleChildIds } = row;
              const hasChildren = visibleChildIds.length > 0;
              const isExpanded = hasChildren && expandedSet.has(node.id);
              const isSelected = effectiveSelectedId === node.id;
              const isPruned = node.status === "pruned";
              const isActiveLeaf = node.status === "active";
              const entropyColor = getEntropyTint(node.entropy, node.status);
              const barColor = getEntropyBarColor(node.entropy, node.status);

              return (
                <motion.div
                  key={node.id}
                  layout={!reduced}
                  initial={
                    reduced ? { opacity: 1 } : { opacity: 0, y: -4 }
                  }
                  animate={{ opacity: 1, y: 0 }}
                  exit={
                    reduced ? { opacity: 0 } : { opacity: 0, y: -4 }
                  }
                  transition={snappy}
                  role="treeitem"
                  aria-level={depth + 1}
                  aria-expanded={hasChildren ? isExpanded : undefined}
                  aria-selected={isSelected}
                  tabIndex={isSelected ? 0 : -1}
                  ref={(el) => {
                    if (el) itemRefs.current.set(node.id, el);
                    else itemRefs.current.delete(node.id);
                  }}
                  onClick={() => {
                    if (disabled) return;
                    setActiveNodeId(node.id);
                  }}
                  onKeyDown={(e) => handleRowKeyDown(e, idx)}
                  style={{ paddingLeft: `${depth * 14 + 8}px` }}
                  className={`group relative flex cursor-pointer items-center gap-2 rounded-xl border py-1.5 pr-2.5 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                    isSelected
                      ? "border-[var(--border-hi)] bg-[var(--surface-2)]"
                      : isPruned
                        ? "border-transparent bg-transparent hover:border-[var(--border)] hover:bg-[var(--surface-2)]/40"
                        : "border-transparent bg-[var(--surface)] hover:border-[var(--border)] hover:bg-[var(--surface-2)]/55"
                  }`}
                >
                  {/* Vertical Spine Indicator */}
                  {depth > 0 && (
                    <span
                      aria-hidden="true"
                      style={{ left: `${depth * 14 - 2}px` }}
                      className={`pointer-events-none absolute top-0 bottom-0 w-px ${
                        isPruned
                          ? "border-l border-dashed border-[var(--border-hi)]"
                          : "bg-[var(--accent)]/45"
                      }`}
                    />
                  )}

                  {/* Chevron Toggle */}
                  {hasChildren ? (
                    <button
                      type="button"
                      tabIndex={-1}
                      disabled={disabled}
                      aria-label={isExpanded ? "Collapse branch" : "Expand branch"}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleExpand(node.id);
                      }}
                      className="flex h-4 w-4 shrink-0 items-center justify-center rounded text-[var(--muted)] hover:bg-[var(--surface-3)] hover:text-[var(--fg)]"
                    >
                      <motion.span
                        animate={{ rotate: isExpanded ? 90 : 0 }}
                        transition={snappy}
                        className="inline-flex"
                      >
                        <ChevronRight size={12} aria-hidden="true" />
                      </motion.span>
                    </button>
                  ) : (
                    <span className="h-4 w-4 shrink-0" aria-hidden="true" />
                  )}

                  {/* Node Status Glyph */}
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full ${
                      isPruned
                        ? "bg-[var(--surface-3)] text-[var(--muted)]"
                        : isActiveLeaf
                          ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                          : "bg-[var(--accent-soft)] text-[var(--accent)]"
                    }`}
                    aria-hidden="true"
                  >
                    {isPruned ? (
                      <Scissors size={9} />
                    ) : isActiveLeaf ? (
                      <Sparkles size={9} />
                    ) : (
                      <CheckCircle2 size={10} />
                    )}
                  </span>

                  {/* Label + Status */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`truncate text-[11.5px] font-medium ${
                          isPruned
                            ? "text-[var(--muted)] line-through decoration-[var(--muted-2)]"
                            : "text-[var(--fg)]"
                        }`}
                      >
                        {node.label}
                      </span>
                    </div>
                  </div>

                  {/* Confidence / Entropy Bar */}
                  <div
                    className="hidden shrink-0 items-center gap-1.5 @[420px]:flex"
                    title={`Confidence ${node.confidence}% · Entropy H=${node.entropy.toFixed(2)}`}
                  >
                    <div className="h-1.5 w-11 overflow-hidden rounded-full bg-[var(--surface-3)]">
                      <motion.div
                        initial={reduced ? false : { width: 0 }}
                        animate={{ width: `${node.confidence}%` }}
                        transition={spring}
                        className="h-full rounded-full"
                        style={{ backgroundColor: barColor }}
                      />
                    </div>
                    <span
                      className="w-8 text-right font-mono text-[9.5px] font-semibold tabular-nums"
                      style={{ color: entropyColor }}
                    >
                      H{node.entropy.toFixed(2)}
                    </span>
                  </div>

                  {/* Token Cost Tag */}
                  <span className="shrink-0 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[9.5px] font-medium tabular-nums text-[var(--muted)]">
                    {node.tokens} tok
                  </span>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>

      {/* Selected Thought Inspector Footer */}
      {selectedNode && (
        <div className="shrink-0 border-t border-[var(--border)] bg-[var(--surface-2)]/75 px-3 py-2">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5">
              <span
                className="rounded-md px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-wide"
                style={
                  selectedNode.status === "pruned"
                    ? {
                        color: "color-mix(in srgb, #e11d48 68%, var(--fg))",
                        backgroundColor:
                          "color-mix(in srgb, #e11d48 13%, transparent)",
                      }
                    : {
                        color: "var(--accent)",
                        backgroundColor: "var(--accent-soft)",
                      }
                }
              >
                {selectedNode.status === "pruned"
                  ? "Pruned Dead-End"
                  : selectedNode.status === "active"
                    ? "Final Synthesis"
                    : "Chosen Path"}
              </span>
              <span className="font-mono text-[10px] tabular-nums text-[var(--muted)]">
                Conf {selectedNode.confidence}% · Entropy{" "}
                {selectedNode.entropy.toFixed(2)}
              </span>
            </div>

            <div className="flex items-center gap-2 font-mono text-[10px] text-[var(--muted)]">
              <span className="inline-flex items-center gap-0.5 tabular-nums">
                <Coins size={10} aria-hidden="true" />
                {selectedNode.tokens} tok
              </span>
              <span className="inline-flex items-center gap-0.5 tabular-nums">
                <Clock size={10} aria-hidden="true" />
                {selectedNode.durationMs}ms
              </span>
            </div>
          </div>

          <p className="mt-1 line-clamp-2 text-[11px] leading-snug text-[var(--fg-2)]">
            {selectedNode.summary}
          </p>

          {selectedNode.pruneReason && (
            <div className="mt-1.5 flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[10.5px] text-[var(--muted)]">
              <Scissors
                size={10}
                className="shrink-0"
                style={{ color: "color-mix(in srgb, #e11d48 68%, var(--fg))" }}
                aria-hidden="true"
              />
              <span className="truncate">
                <strong className="font-medium text-[var(--fg-2)]">
                  Pruned:
                </strong>{" "}
                {selectedNode.pruneReason}
              </span>
            </div>
          )}
        </div>
      )}
    </ProShell>
  );
}
