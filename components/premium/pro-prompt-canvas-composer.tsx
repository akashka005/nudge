"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  Braces,
  Check,
  ChevronDown,
  CornerDownLeft,
  FileCode2,
  FileImage,
  FileSpreadsheet,
  FileText,
  Paperclip,
  RefreshCw,
  Send,
  Slash,
  Sparkles,
  UploadCloud,
  X,
} from "lucide-react";
import {
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type ComposerState = "ready" | "loading" | "empty" | "error";

export interface SlashCommand {
  id: string;
  trigger: string;
  label: string;
  description: string;
  tokenWeight: number;
}

export interface PromptVariable {
  id: string;
  name: string;
  value: string;
}

export interface PromptAttachment {
  id: string;
  name: string;
  sizeLabel: string;
  kind: "code" | "image" | "csv" | "doc";
  status: "uploading" | "done" | "error";
  progress: number;
  errorMessage?: string;
  tokenWeight: number;
}

export interface ModelOption {
  id: string;
  label: string;
  shortLabel: string;
  contextLabel: string;
  latencyLabel: string;
}

export interface SentPromptRecord {
  id: string;
  model: string;
  estimatedTokens: number;
  commandCount: number;
  variableCount: number;
  attachmentCount: number;
  preview: string;
}

export interface ProPromptCanvasComposerProps {
  value?: string;
  defaultValue?: string;
  onChange?: (next: string) => void;
  model?: string;
  defaultModel?: string;
  onModelChange?: (modelId: string) => void;
  maxTokens?: number;
  state?: ComposerState;
  disabled?: boolean;
  onSubmit?: (payload: {
    prompt: string;
    commands: SlashCommand[];
    variables: PromptVariable[];
    attachments: PromptAttachment[];
    model: string;
    estimatedTokens: number;
  }) => void;
  onRetry?: () => void;
  className?: string;
}

const SLASH_COMMANDS: readonly SlashCommand[] = [
  {
    id: "summarize",
    trigger: "/summarize",
    label: "Summarize",
    description: "Distill key diffs, risks, and action items",
    tokenWeight: 48,
  },
  {
    id: "refactor",
    trigger: "/refactor",
    label: "Refactor",
    description: "Rewrite module with strict types & zero side-effects",
    tokenWeight: 64,
  },
  {
    id: "sql",
    trigger: "/sql",
    label: "SQL Query",
    description: "Generate parameterized Postgres query + index plan",
    tokenWeight: 52,
  },
  {
    id: "audit",
    trigger: "/audit",
    label: "Security Audit",
    description: "Check auth boundaries, rate limits, and PII leaks",
    tokenWeight: 72,
  },
];

const MODEL_OPTIONS: readonly ModelOption[] = [
  {
    id: "claude-4.5-sonnet",
    label: "Claude 4.5 Sonnet",
    shortLabel: "Sonnet 4.5",
    contextLabel: "200k ctx",
    latencyLabel: "Fast",
  },
  {
    id: "gpt-5-mini",
    label: "GPT-5 Mini",
    shortLabel: "GPT-5 Mini",
    contextLabel: "128k ctx",
    latencyLabel: "Ultra",
  },
  {
    id: "gemini-2.5-pro",
    label: "Gemini 2.5 Pro",
    shortLabel: "Gemini 2.5",
    contextLabel: "1M ctx",
    latencyLabel: "Deep",
  },
];

const MOCK_FILES: readonly {
  name: string;
  sizeLabel: string;
  kind: PromptAttachment["kind"];
  tokenWeight: number;
  simulateError?: boolean;
}[] = [
  {
    name: "trace-dump.json",
    sizeLabel: "42 KB",
    kind: "code",
    tokenWeight: 420,
    simulateError: true,
  },
  {
    name: "funnel-metrics.csv",
    sizeLabel: "18 KB",
    kind: "csv",
    tokenWeight: 260,
  },
  {
    name: "architecture.png",
    sizeLabel: "194 KB",
    kind: "image",
    tokenWeight: 512,
  },
  {
    name: "runbook-v3.md",
    sizeLabel: "9 KB",
    kind: "doc",
    tokenWeight: 185,
  },
];

const VARIABLE_PRESETS: readonly { name: string; value: string }[] = [
  { name: "region", value: "us-east-1" },
  { name: "window", value: "30d" },
  { name: "owner", value: "billing-core" },
  { name: "sla_ms", value: "250" },
];

function getAttachmentIcon(kind: PromptAttachment["kind"]) {
  switch (kind) {
    case "code":
      return FileCode2;
    case "image":
      return FileImage;
    case "csv":
      return FileSpreadsheet;
    default:
      return FileText;
  }
}

export function ProPromptCanvasComposer({
  value,
  defaultValue = "Analyze latency regressions in {{target_table}} and propose a zero-downtime migration.",
  onChange,
  model,
  defaultModel = "claude-4.5-sonnet",
  onModelChange,
  maxTokens = 4096,
  state = "ready",
  disabled = false,
  onSubmit,
  onRetry,
  className = "",
}: ProPromptCanvasComposerProps) {
  const { spring, reduced } = useProMotion();
  const [internalState, setInternalState] = useState<ComposerState | null>(null);
  const effectiveState = internalState ?? state;

  const [prompt, setPrompt] = useControllable<string>(
    value,
    defaultValue,
    onChange,
  );
  const [selectedModelId, setSelectedModelId] = useControllable<string>(
    model,
    defaultModel,
    onModelChange,
  );

  const [commands, setCommands] = useState<SlashCommand[]>([SLASH_COMMANDS[2]]);
  const [variables, setVariables] = useState<PromptVariable[]>([
    { id: "v-1", name: "target_table", value: "billing_events" },
  ]);
  const [editingVarId, setEditingVarId] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<PromptAttachment[]>([
    {
      id: "att-0",
      name: "pricing_schema.sql",
      sizeLabel: "14 KB",
      kind: "code",
      status: "done",
      progress: 100,
      tokenWeight: 310,
    },
  ]);

  // Slash-command popover state
  const [slashOpen, setSlashOpen] = useState(false);
  const [slashQuery, setSlashQuery] = useState("");
  const [slashHighlight, setSlashHighlight] = useState(0);

  // Model dropdown & drag-over state
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  // Sent toast feedback
  const [sentHistory, setSentHistory] = useState<SentPromptRecord[]>([]);
  const [activeToast, setActiveToast] = useState<SentPromptRecord | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const idCounterRef = useRef(20);
  const mockFileIdxRef = useRef(0);
  const varPresetIdxRef = useRef(0);
  const activeTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const t = setTimeout(() => {
      activeTimersRef.current.delete(t);
      fn();
    }, ms);
    activeTimersRef.current.add(t);
    return t;
  }, []);

  useEffect(() => {
    const timers = activeTimersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
    };
  }, []);

  const filteredCommands = useMemo(() => {
    const q = slashQuery.trim().toLowerCase();
    if (!q) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (cmd) =>
        cmd.id.includes(q) ||
        cmd.label.toLowerCase().includes(q) ||
        cmd.description.toLowerCase().includes(q),
    );
  }, [slashQuery]);

  const activeModel = useMemo(
    () => MODEL_OPTIONS.find((m) => m.id === selectedModelId) ?? MODEL_OPTIONS[0],
    [selectedModelId],
  );

  // Live token estimator
  const estimatedTokens = useMemo(() => {
    const textTokens = Math.ceil(prompt.trim().length / 3.6);
    const cmdTokens = commands.reduce((acc, c) => acc + c.tokenWeight, 0);
    const varTokens = variables.reduce(
      (acc, v) => acc + Math.ceil((v.name.length + v.value.length + 6) / 3.5),
      0,
    );
    const fileTokens = attachments
      .filter((a) => a.status === "done")
      .reduce((acc, a) => acc + a.tokenWeight, 0);
    return textTokens + cmdTokens + varTokens + fileTokens;
  }, [prompt, commands, variables, attachments]);

  const tokenRatio = Math.min(1, estimatedTokens / Math.max(1, maxTokens));
  const tokenColor =
    tokenRatio > 0.85
      ? "#ef4444"
      : tokenRatio > 0.62
        ? "#d97706"
        : "var(--accent)";

  const runSimulatedUpload = useCallback(
    (attachmentId: string, shouldFail: boolean) => {
      const steps = shouldFail ? [22, 54, 68] : [26, 62, 88, 100];
      steps.forEach((pct, idx) => {
        scheduleTimer(() => {
          setAttachments((curr) =>
            curr.map((att) => {
              if (att.id !== attachmentId) return att;
              if (shouldFail && idx === steps.length - 1) {
                return {
                  ...att,
                  status: "error",
                  progress: pct,
                  errorMessage: "Upload timeout",
                };
              }
              return {
                ...att,
                progress: pct,
                status: pct >= 100 ? "done" : "uploading",
                errorMessage: undefined,
              };
            }),
          );
        }, (idx + 1) * 180);
      });
    },
    [scheduleTimer],
  );

  const handleAddMockFile = useCallback(() => {
    if (disabled) return;
    const spec = MOCK_FILES[mockFileIdxRef.current % MOCK_FILES.length];
    mockFileIdxRef.current += 1;
    idCounterRef.current += 1;
    const id = `att-${idCounterRef.current}`;

    const nextFile: PromptAttachment = {
      id,
      name: spec.name,
      sizeLabel: spec.sizeLabel,
      kind: spec.kind,
      status: "uploading",
      progress: 8,
      tokenWeight: spec.tokenWeight,
    };

    setAttachments((curr) => [...curr, nextFile]);
    runSimulatedUpload(id, Boolean(spec.simulateError));
  }, [disabled, runSimulatedUpload]);

  const handleRetryAttachment = useCallback(
    (id: string) => {
      if (disabled) return;
      setAttachments((curr) =>
        curr.map((att) =>
          att.id === id
            ? { ...att, status: "uploading", progress: 14, errorMessage: undefined }
            : att,
        ),
      );
      runSimulatedUpload(id, false);
    },
    [disabled, runSimulatedUpload],
  );

  const handleRemoveAttachment = useCallback(
    (id: string) => {
      if (disabled) return;
      setAttachments((curr) => curr.filter((a) => a.id !== id));
    },
    [disabled],
  );

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragOver(false);
      if (disabled) return;

      const droppedFiles = Array.from(e.dataTransfer.files);
      if (droppedFiles.length === 0) {
        handleAddMockFile();
        return;
      }

      droppedFiles.slice(0, 3).forEach((file) => {
        idCounterRef.current += 1;
        const id = `att-${idCounterRef.current}`;
        const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
        const kind: PromptAttachment["kind"] = /^(png|jpg|jpeg|webp|svg)$/.test(
          ext,
        )
          ? "image"
          : ext === "csv"
            ? "csv"
            : /^(ts|tsx|js|sql|json|py)$/.test(ext)
              ? "code"
              : "doc";
        const kb = Math.max(1, Math.round(file.size / 1024));
        setAttachments((curr) => [
          ...curr,
          {
            id,
            name: file.name,
            sizeLabel: `${kb} KB`,
            kind,
            status: "uploading",
            progress: 12,
            tokenWeight: Math.min(900, Math.max(80, kb * 14)),
          },
        ]);
        runSimulatedUpload(id, false);
      });
    },
    [disabled, handleAddMockFile, runSimulatedUpload],
  );

  const selectSlashCommand = useCallback(
    (cmd: SlashCommand) => {
      setCommands((curr) =>
        curr.some((c) => c.id === cmd.id) ? curr : [...curr, cmd],
      );
      // Strip trailing /query token from prompt
      const cleaned = prompt.replace(/(^|\s)\/[a-zA-Z0-9_-]*$/, "$1");
      setPrompt(cleaned);
      setSlashOpen(false);
      setSlashQuery("");
      setSlashHighlight(0);
      textareaRef.current?.focus();
    },
    [prompt, setPrompt],
  );

  const handleAddVariable = useCallback(() => {
    if (disabled) return;
    const preset =
      VARIABLE_PRESETS[varPresetIdxRef.current % VARIABLE_PRESETS.length];
    varPresetIdxRef.current += 1;
    idCounterRef.current += 1;
    const suffix = variables.some((v) => v.name === preset.name)
      ? `_${idCounterRef.current}`
      : "";
    const varName = `${preset.name}${suffix}`;
    const newVar: PromptVariable = {
      id: `v-${idCounterRef.current}`,
      name: varName,
      value: preset.value,
    };
    setVariables((curr) => [...curr, newVar]);
    setEditingVarId(newVar.id);
    setPrompt((curr) => {
      const spacer = curr.length > 0 && !curr.endsWith(" ") ? " " : "";
      return `${curr}${spacer}{{${varName}}}`;
    });
  }, [disabled, variables, setPrompt]);

  const handlePromptChange = useCallback(
    (nextVal: string) => {
      setPrompt(nextVal);
      const slashMatch = nextVal.match(/(?:^|\s)\/([a-zA-Z0-9_-]*)$/);
      if (slashMatch) {
        setSlashOpen(true);
        setSlashQuery(slashMatch[1]);
        setSlashHighlight(0);
      } else if (slashOpen) {
        setSlashOpen(false);
        setSlashQuery("");
      }
    },
    [setPrompt, slashOpen],
  );

  const canSubmit =
    !disabled &&
    effectiveState === "ready" &&
    (prompt.trim().length > 0 || commands.length > 0) &&
    !attachments.some((a) => a.status === "uploading");

  const handleSubmit = useCallback(() => {
    if (!canSubmit) return;
    idCounterRef.current += 1;
    const record: SentPromptRecord = {
      id: `sent-${idCounterRef.current}`,
      model: activeModel.shortLabel,
      estimatedTokens,
      commandCount: commands.length,
      variableCount: variables.length,
      attachmentCount: attachments.filter((a) => a.status === "done").length,
      preview: prompt.trim().slice(0, 56) || commands.map((c) => c.trigger).join(" "),
    };

    onSubmit?.({
      prompt,
      commands,
      variables,
      attachments,
      model: activeModel.id,
      estimatedTokens,
    });

    setSentHistory((curr) => [record, ...curr].slice(0, 6));
    setActiveToast(record);
    setSlashOpen(false);
    setModelMenuOpen(false);

    scheduleTimer(() => {
      setActiveToast((curr) => (curr?.id === record.id ? null : curr));
    }, 3400);
  }, [
    canSubmit,
    activeModel,
    estimatedTokens,
    commands,
    variables,
    attachments,
    prompt,
    onSubmit,
    scheduleTimer,
  ]);

  const handleTextareaKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (slashOpen && filteredCommands.length > 0) {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          setSlashHighlight((i) => (i + 1) % filteredCommands.length);
          return;
        }
        if (e.key === "ArrowUp") {
          e.preventDefault();
          setSlashHighlight(
            (i) => (i - 1 + filteredCommands.length) % filteredCommands.length,
          );
          return;
        }
        if (e.key === "Enter" || e.key === "Tab") {
          e.preventDefault();
          selectSlashCommand(
            filteredCommands[slashHighlight] ?? filteredCommands[0],
          );
          return;
        }
        if (e.key === "Escape") {
          e.preventDefault();
          setSlashOpen(false);
          return;
        }
      }

      if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        handleSubmit();
      }
    },
    [slashOpen, filteredCommands, slashHighlight, selectSlashCommand, handleSubmit],
  );

  const handleRetryInternal = useCallback(() => {
    if (onRetry) {
      onRetry();
    } else {
      setInternalState("ready");
    }
  }, [onRetry]);

  return (
    <section
      aria-label="Multimodal prompt canvas composer"
      data-disabled={disabled ? "true" : undefined}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled && effectiveState === "ready") setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={handleDrop}
      className={`@container relative flex h-full w-full max-w-full flex-col overflow-hidden rounded-2xl border bg-[var(--surface)] text-[var(--fg)] transition-colors ${
        isDragOver
          ? "border-[var(--accent)]"
          : "border-[var(--border)]"
      } ${disabled ? "opacity-60" : ""} ${className}`}
    >
      {/* Drag-Drop Overlay */}
      <AnimatePresence>
        {isDragOver && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="pointer-events-none absolute inset-0 z-40 flex flex-col items-center justify-center gap-1.5 backdrop-blur-[2px]"
            style={{ background: "color-mix(in srgb, var(--surface) 88%, var(--accent))" }}
          >
            <UploadCloud size={20} style={{ color: "var(--accent)" }} />
            <span className="text-[12px] font-semibold text-[var(--fg)]">
              Drop files to attach to context
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Bar: Commands, Variables & Token Gauge */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface-3)]"
            style={{ color: "color-mix(in srgb, var(--accent) 82%, var(--fg))" }}
          >
            <Sparkles size={11} />
          </span>
          <span className="truncate text-[11.5px] font-semibold tracking-tight text-[var(--fg)]">
            Prompt Canvas
          </span>
          {sentHistory.length > 0 && (
            <span className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[9.5px] text-[var(--muted)]">
              {sentHistory.length} sent
            </span>
          )}
        </div>

        {/* Live Token Estimator */}
        <div
          className="flex shrink-0 items-center gap-1.5"
          aria-label={`Estimated ${estimatedTokens} of ${maxTokens} tokens`}
        >
          <span className="font-mono text-[10px] tabular-nums text-[var(--muted)]">
            {estimatedTokens.toLocaleString()} / {maxTokens.toLocaleString()} tok
          </span>
          <div className="h-1.5 w-12 overflow-hidden rounded-full bg-[var(--surface-3)]">
            <motion.div
              className="h-full rounded-full"
              animate={{ width: `${Math.max(4, Math.round(tokenRatio * 100))}%` }}
              transition={spring}
              style={{ background: tokenColor }}
            />
          </div>
        </div>
      </header>

      {effectiveState !== "ready" ? (
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <ProStateView
            kind={effectiveState}
            title={
              effectiveState === "loading"
                ? "Indexing workspace context"
                : effectiveState === "empty"
                  ? "Composer reset"
                  : "Token quota service unavailable"
            }
            detail={
              effectiveState === "error"
                ? "Could not verify model rate limits. Retry to unlock submission."
                : effectiveState === "empty"
                  ? "Type / for slash commands or attach files to begin composing."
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
        <>
          {/* Main Scrollable Prompt Surface */}
          <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-2">
            {/* Active Command & Variable Chips */}
            {(commands.length > 0 || variables.length > 0) && (
              <div className="mb-2 flex flex-wrap items-center gap-1">
                {commands.map((cmd) => (
                  <motion.span
                    key={cmd.id}
                    layout={!reduced}
                    initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={spring}
                    className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-medium"
                    style={{
                      background: "var(--accent-soft)",
                      borderColor: "color-mix(in srgb, var(--accent) 34%, transparent)",
                      color: "color-mix(in srgb, var(--accent) 82%, var(--fg))",
                    }}
                  >
                    <span>{cmd.trigger}</span>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() =>
                        setCommands((curr) => curr.filter((c) => c.id !== cmd.id))
                      }
                      aria-label={`Remove ${cmd.trigger} command`}
                      className="rounded hover:opacity-75"
                    >
                      <X size={9} />
                    </button>
                  </motion.span>
                ))}

                {variables.map((v) => {
                  const isEditing = editingVarId === v.id;
                  return (
                    <motion.div
                      key={v.id}
                      layout={!reduced}
                      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={spring}
                      className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px]"
                      style={{
                        background: "color-mix(in srgb, #2563eb 12%, transparent)",
                        borderColor: "color-mix(in srgb, #2563eb 30%, transparent)",
                        color: "color-mix(in srgb, #2563eb 72%, var(--fg))",
                      }}
                    >
                      {isEditing ? (
                        <form
                          className="inline-flex items-center gap-1"
                          onSubmit={(e) => {
                            e.preventDefault();
                            setEditingVarId(null);
                          }}
                        >
                          <input
                            type="text"
                            aria-label="Variable name"
                            value={v.name}
                            onChange={(e) =>
                              setVariables((curr) =>
                                curr.map((item) =>
                                  item.id === v.id
                                    ? {
                                        ...item,
                                        name: e.target.value.replace(/\s+/g, "_"),
                                      }
                                    : item,
                                ),
                              )
                            }
                            className="w-16 rounded bg-[var(--surface)] px-1 text-[10px] text-[var(--fg)] focus:outline-none"
                          />
                          <span>=</span>
                          <input
                            type="text"
                            aria-label="Variable value"
                            value={v.value}
                            autoFocus
                            onChange={(e) =>
                              setVariables((curr) =>
                                curr.map((item) =>
                                  item.id === v.id
                                    ? { ...item, value: e.target.value }
                                    : item,
                                ),
                              )
                            }
                            onKeyDown={(e) => {
                              if (e.key === "Escape") setEditingVarId(null);
                            }}
                            className="w-20 rounded bg-[var(--surface)] px-1 text-[10px] text-[var(--fg)] focus:outline-none"
                          />
                          <button
                            type="submit"
                            aria-label="Save variable"
                            className="rounded p-0.5 hover:opacity-80"
                          >
                            <Check size={9} />
                          </button>
                        </form>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => setEditingVarId(v.id)}
                            title="Click to edit variable key & value"
                            className="inline-flex items-center gap-0.5 text-left hover:underline"
                          >
                            <span>{`{{${v.name}}}`}</span>
                            <span className="opacity-70">={v.value}</span>
                          </button>
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() =>
                              setVariables((curr) =>
                                curr.filter((item) => item.id !== v.id),
                              )
                            }
                            aria-label={`Remove variable ${v.name}`}
                            className="rounded hover:opacity-75"
                          >
                            <X size={9} />
                          </button>
                        </>
                      )}
                    </motion.div>
                  );
                })}
              </div>
            )}

            {/* Textarea Editor */}
            <textarea
              ref={textareaRef}
              disabled={disabled}
              value={prompt}
              onChange={(e) => handlePromptChange(e.target.value)}
              onKeyDown={handleTextareaKeyDown}
              placeholder="Type / for commands, click + Var for variables, or drop files…"
              aria-label="Prompt message editor"
              aria-controls={slashOpen ? "pro-slash-menu" : undefined}
              rows={3}
              className="min-h-[54px] w-full flex-1 resize-none bg-transparent text-[12px] leading-relaxed text-[var(--fg)] placeholder:text-[var(--muted-2)] focus:outline-none disabled:cursor-not-allowed"
            />

            {/* Slash-Command Popover (anchored inside scroll container so never clipped) */}
            <AnimatePresence>
              {slashOpen && filteredCommands.length > 0 && (
                <motion.div
                  id="pro-slash-menu"
                  role="listbox"
                  aria-label="Slash commands"
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: 4, scale: 0.98 }}
                  transition={spring}
                  className="sticky bottom-0 z-30 mt-1 max-h-[126px] overflow-y-auto rounded-xl border border-[var(--border-hi)] bg-[var(--surface)] p-1 shadow-xl"
                >
                  {filteredCommands.map((cmd, idx) => {
                    const active = idx === slashHighlight;
                    return (
                      <button
                        key={cmd.id}
                        type="button"
                        role="option"
                        aria-selected={active}
                        onMouseEnter={() => setSlashHighlight(idx)}
                        onClick={() => selectSlashCommand(cmd)}
                        className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left transition ${
                          active
                            ? "bg-[var(--surface-3)] text-[var(--fg)]"
                            : "text-[var(--fg-2)] hover:bg-[var(--surface-2)]"
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-1.5">
                          <code
                            className="shrink-0 font-mono text-[10.5px] font-semibold"
                            style={{
                              color:
                                "color-mix(in srgb, var(--accent) 82%, var(--fg))",
                            }}
                          >
                            {cmd.trigger}
                          </code>
                          <span className="truncate text-[10.5px] text-[var(--muted)]">
                            {cmd.description}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[9.5px] text-[var(--muted)]">
                          +{cmd.tokenWeight}t
                        </span>
                      </button>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>

            {/* Attachment Bar */}
            {attachments.length > 0 && (
              <div
                aria-label="Attached files"
                className="mt-1.5 flex flex-wrap items-center gap-1.5 border-t border-[var(--border)]/70 pt-1.5"
              >
                {attachments.map((att) => {
                  const FileIcon = getAttachmentIcon(att.kind);
                  const isError = att.status === "error";
                  const isUploading = att.status === "uploading";
                  return (
                    <div
                      key={att.id}
                      className="relative flex max-w-full items-center gap-1.5 overflow-hidden rounded-lg border px-2 py-1 text-[10px]"
                      style={
                        isError
                          ? {
                              borderColor:
                                "color-mix(in srgb, #ef4444 38%, transparent)",
                              background:
                                "color-mix(in srgb, #ef4444 10%, transparent)",
                            }
                          : {
                              borderColor: "var(--border)",
                              background: "var(--surface-2)",
                            }
                      }
                    >
                      {isUploading && (
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 left-0 opacity-20 transition-all duration-150"
                          style={{
                            width: `${att.progress}%`,
                            background: "var(--accent)",
                          }}
                        />
                      )}
                      {isError ? (
                        <AlertCircle
                          size={11}
                          className="shrink-0"
                          style={{
                            color: "color-mix(in srgb, #ef4444 74%, var(--fg))",
                          }}
                        />
                      ) : (
                        <FileIcon
                          size={11}
                          className="shrink-0 text-[var(--muted)]"
                        />
                      )}
                      <span className="max-w-[110px] truncate font-medium text-[var(--fg)]">
                        {att.name}
                      </span>
                      {isUploading ? (
                        <span className="font-mono text-[9.5px] tabular-nums text-[var(--muted)]">
                          {att.progress}%
                        </span>
                      ) : isError ? (
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => handleRetryAttachment(att.id)}
                          aria-label={`Retry uploading ${att.name}`}
                          className="inline-flex items-center gap-0.5 rounded px-1 py-0.5 font-mono text-[9.5px] font-semibold transition hover:underline"
                          style={{
                            color: "color-mix(in srgb, #ef4444 74%, var(--fg))",
                          }}
                        >
                          <RefreshCw size={8.5} />
                          Retry
                        </button>
                      ) : (
                        <span className="font-mono text-[9.5px] text-[var(--muted)]">
                          {att.sizeLabel}
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => handleRemoveAttachment(att.id)}
                        aria-label={`Remove ${att.name}`}
                        className="rounded p-0.5 text-[var(--muted)] transition hover:text-[var(--fg)]"
                      >
                        <X size={9} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Sent Status Toast */}
          <AnimatePresence>
            {activeToast && (
              <motion.div
                role="status"
                aria-live="polite"
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                transition={spring}
                className="mx-3 mb-1.5 flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[10.5px]"
                style={{
                  borderColor: "color-mix(in srgb, #10b981 34%, transparent)",
                  background: "color-mix(in srgb, #10b981 12%, transparent)",
                  color: "color-mix(in srgb, #10b981 74%, var(--fg))",
                }}
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <Check size={11} className="shrink-0" />
                  <span className="truncate font-medium">
                    Dispatched to {activeModel.shortLabel} &middot;{" "}
                    {activeToast.estimatedTokens} tok
                    {activeToast.attachmentCount > 0
                      ? ` · ${activeToast.attachmentCount} file`
                      : ""}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveToast(null)}
                  aria-label="Dismiss sent toast"
                  className="shrink-0 opacity-75 hover:opacity-100"
                >
                  <X size={10} />
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Bottom Composer Toolbar */}
          <footer className="relative flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-t border-[var(--border)] bg-[var(--surface-2)]/65 px-2.5 py-1.5">
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  setSlashOpen((o) => !o);
                  setSlashQuery("");
                  setSlashHighlight(0);
                }}
                aria-label="Open slash command menu"
                aria-expanded={slashOpen}
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-1.5 py-1 text-[10.5px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:opacity-45"
              >
                <Slash size={10} />
                <span className="hidden @xs:inline">Cmd</span>
              </button>

              <button
                type="button"
                disabled={disabled}
                onClick={handleAddVariable}
                aria-label="Insert editable variable pill"
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-1.5 py-1 text-[10.5px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:opacity-45"
              >
                <Braces size={10} />
                <span>+ Var</span>
              </button>

              <button
                type="button"
                disabled={disabled}
                onClick={handleAddMockFile}
                aria-label="Add mock attachment file"
                className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-1.5 py-1 text-[10.5px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:opacity-45"
              >
                <Paperclip size={10} />
                <span>+ File</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Model Selector Pill */}
              <div className="relative">
                <button
                  type="button"
                  disabled={disabled}
                  aria-haspopup="listbox"
                  aria-expanded={modelMenuOpen}
                  onClick={() => setModelMenuOpen((o) => !o)}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[10.5px] font-medium text-[var(--fg)] transition hover:border-[var(--border-hi)] disabled:opacity-45"
                >
                  <span className="max-w-[82px] truncate">
                    {activeModel.shortLabel}
                  </span>
                  <ChevronDown size={10} className="text-[var(--muted)]" />
                </button>

                <AnimatePresence>
                  {modelMenuOpen && (
                    <motion.div
                      role="listbox"
                      aria-label="Select AI model"
                      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
                      transition={spring}
                      className="absolute right-0 bottom-full z-30 mb-1.5 w-44 rounded-xl border border-[var(--border-hi)] bg-[var(--surface)] p-1 shadow-xl"
                    >
                      {MODEL_OPTIONS.map((opt) => {
                        const selected = opt.id === activeModel.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            onClick={() => {
                              setSelectedModelId(opt.id);
                              setModelMenuOpen(false);
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition ${
                              selected
                                ? "bg-[var(--surface-3)] text-[var(--fg)]"
                                : "text-[var(--fg-2)] hover:bg-[var(--surface-2)]"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="truncate text-[10.5px] font-semibold">
                                {opt.label}
                              </div>
                              <div className="font-mono text-[9px] text-[var(--muted)]">
                                {opt.contextLabel} &middot; {opt.latencyLabel}
                              </div>
                            </div>
                            {selected && (
                              <Check
                                size={11}
                                style={{ color: "var(--accent)" }}
                                className="shrink-0"
                              />
                            )}
                          </button>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Submit Button (⌘+Enter) */}
              <button
                type="button"
                disabled={!canSubmit}
                onClick={handleSubmit}
                aria-label="Send prompt (Command plus Enter)"
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10.5px] font-semibold transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                style={{
                  background: "var(--accent)",
                  color: "var(--accent-fg)",
                }}
              >
                <Send size={10} />
                <span className="hidden @xs:inline">Send</span>
                <kbd className="hidden items-center gap-0.5 rounded bg-black/20 px-1 py-0.5 font-mono text-[8.5px] @sm:inline-flex">
                  ⌘<CornerDownLeft size={8} />
                </kbd>
              </button>
            </div>
          </footer>
        </>
      )}
    </section>
  );
}

export default ProPromptCanvasComposer;
