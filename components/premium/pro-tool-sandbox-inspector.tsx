"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Gauge,
  Play,
  RotateCcw,
  TerminalSquare,
  TimerOff,
  Wand2,
  XCircle,
} from "lucide-react";
import { ProStateView, useProMotion } from "./_shared/motion";

export type ToolSandboxState = "ready" | "loading" | "empty" | "error";

export interface MetricRow {
  key: string;
  label: string;
  value: string;
  delta?: string;
}

export interface ReplayResult {
  rows: MetricRow[];
  latencyMs: number;
  runIndex: number;
}

export interface ProToolSandboxInspectorProps {
  toolName?: string;
  callId?: string;
  initialArgs?: string;
  baselineLatencyMs?: number;
  baselineRows?: MetricRow[];
  onReplay?: (args: Record<string, unknown>) => Promise<MetricRow[]> | MetricRow[];
  state?: ToolSandboxState;
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

const DEFAULT_ARGS = JSON.stringify(
  {
    metric: "net_mrr",
    window: "30d",
    limit: 3,
    include_churn: true,
  },
  null,
  2,
);

const DEFAULT_BASELINE_ROWS: MetricRow[] = [
  { key: "net_mrr", label: "net_mrr", value: "$148.2k", delta: "+6.4%" },
  { key: "active_orgs", label: "active_orgs", value: "1,284", delta: "+3.1%" },
  { key: "nrr", label: "nrr_pct", value: "114.2%", delta: "+1.2%" },
];

const DEFAULT_INITIAL_REPLAY_ROWS: MetricRow[] = [
  { key: "net_mrr", label: "net_mrr", value: "$154.6k", delta: "+4.3%" },
  { key: "active_orgs", label: "active_orgs", value: "1,284", delta: "0.0%" },
  { key: "nrr", label: "nrr_pct", value: "116.8%", delta: "+2.6%" },
  { key: "gross_churn", label: "gross_churn", value: "1.9%", delta: "new" },
];

interface JsonValidationResult {
  valid: boolean;
  parsed: Record<string, unknown> | null;
  errorLine: number | null;
  errorMessage: string | null;
  schemaWarning: string | null;
}

function getLineFromCharIndex(source: string, index: number): number {
  const clamped = Math.max(0, Math.min(source.length, index));
  let line = 1;
  for (let i = 0; i < clamped; i += 1) {
    if (source.charCodeAt(i) === 10) line += 1;
  }
  return line;
}

function validateJsonArgs(raw: string): JsonValidationResult {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {
        valid: false,
        parsed: null,
        errorLine: 1,
        errorMessage: "Arguments root must be a JSON object",
        schemaWarning: null,
      };
    }

    const record = parsed as Record<string, unknown>;
    let schemaWarning: string | null = null;
    if (typeof record.metric !== "string" || record.metric.trim() === "") {
      schemaWarning = 'Expected non-empty string field "metric"';
    } else if (
      record.limit !== undefined &&
      (typeof record.limit !== "number" ||
        !Number.isInteger(record.limit) ||
        record.limit < 1 ||
        record.limit > 25)
    ) {
      schemaWarning = '"limit" should be an integer between 1 and 25';
    }

    return {
      valid: true,
      parsed: record,
      errorLine: null,
      errorMessage: null,
      schemaWarning,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Invalid JSON syntax";
    let errorLine = 1;

    const lineMatch = msg.match(/line\s+(\d+)/i);
    if (lineMatch) {
      errorLine = Math.max(1, Number(lineMatch[1]));
    } else {
      const posMatch = msg.match(/position\s+(\d+)/i);
      if (posMatch) {
        errorLine = getLineFromCharIndex(raw, Number(posMatch[1]));
      } else {
        // Fallback: point to last non-empty line for unexpected EOF
        const lines = raw.split("\n");
        for (let i = lines.length - 1; i >= 0; i -= 1) {
          if (lines[i].trim().length > 0) {
            errorLine = i + 1;
            break;
          }
        }
      }
    }

    const cleanMessage = msg
      .replace(/^JSON\.parse:\s*/i, "")
      .replace(/\s+at position \d+.*$/i, "")
      .slice(0, 72);

    return {
      valid: false,
      parsed: null,
      errorLine,
      errorMessage: cleanMessage,
      schemaWarning: null,
    };
  }
}

function synthesizeReplayRows(
  args: Record<string, unknown>,
  runIndex: number,
): { rows: MetricRow[]; latencyMs: number } {
  const windowStr = typeof args.window === "string" ? args.window : "30d";
  const metricStr = typeof args.metric === "string" ? args.metric : "net_mrr";
  const limitNum =
    typeof args.limit === "number" && Number.isFinite(args.limit)
      ? Math.max(1, Math.min(5, Math.round(args.limit)))
      : 3;
  const includeChurn = Boolean(args.include_churn);

  const windowScale =
    windowStr === "7d" ? 0.94 : windowStr === "90d" ? 1.16 : 1.04;
  const jitter = (runIndex % 3) * 0.012;
  const mrr = (148.2 * (windowScale + jitter)).toFixed(1);
  const orgs = Math.round(1284 * (windowStr === "90d" ? 1.07 : 1 + jitter * 0.5));
  const nrr = (114.2 + (windowStr === "7d" ? -0.9 : 2.4) + (runIndex % 2) * 0.4).toFixed(1);

  const pool: MetricRow[] = [
    {
      key: "net_mrr",
      label: metricStr.slice(0, 14),
      value: `$${mrr}k`,
      delta: windowStr === "7d" ? "-2.1%" : "+4.3%",
    },
    {
      key: "active_orgs",
      label: "active_orgs",
      value: orgs.toLocaleString(),
      delta: orgs === 1284 ? "0.0%" : `+${orgs - 1284}`,
    },
    {
      key: "nrr",
      label: "nrr_pct",
      value: `${nrr}%`,
      delta: windowStr === "7d" ? "-0.9%" : "+2.6%",
    },
    {
      key: "arpu",
      label: "arpu_usd",
      value: `$${(119.5 * windowScale).toFixed(0)}`,
      delta: "+3.4%",
    },
    {
      key: "expansion",
      label: "expansion",
      value: `$${(21.4 * windowScale).toFixed(1)}k`,
      delta: "+8.1%",
    },
  ];

  const rows = pool.slice(0, limitNum);
  if (includeChurn) {
    rows.push({
      key: "gross_churn",
      label: "gross_churn",
      value: windowStr === "90d" ? "2.4%" : "1.9%",
      delta: "new",
    });
  }

  const latencyMs =
    118 +
    limitNum * 11 +
    (windowStr === "90d" ? 46 : windowStr === "7d" ? -14 : 8) +
    ((runIndex * 19) % 29);

  return { rows, latencyMs };
}

type DiffKind = "unchanged" | "changed" | "added" | "removed";

interface DiffEntry {
  key: string;
  label: string;
  prevValue: string | null;
  nextValue: string | null;
  kind: DiffKind;
}

function computeRowDiff(
  prevRows: MetricRow[],
  nextRows: MetricRow[],
): DiffEntry[] {
  const prevMap = new Map(prevRows.map((r) => [r.key, r]));
  const nextMap = new Map(nextRows.map((r) => [r.key, r]));
  const orderedKeys: string[] = [];

  for (const r of prevRows) {
    if (!orderedKeys.includes(r.key)) orderedKeys.push(r.key);
  }
  for (const r of nextRows) {
    if (!orderedKeys.includes(r.key)) orderedKeys.push(r.key);
  }

  return orderedKeys.map((key) => {
    const prev = prevMap.get(key);
    const next = nextMap.get(key);
    if (prev && next) {
      return {
        key,
        label: next.label,
        prevValue: prev.value,
        nextValue: next.value,
        kind: prev.value === next.value ? "unchanged" : "changed",
      };
    }
    if (next) {
      return {
        key,
        label: next.label,
        prevValue: null,
        nextValue: next.value,
        kind: "added",
      };
    }
    return {
      key,
      label: prev?.label ?? key,
      prevValue: prev?.value ?? null,
      nextValue: null,
      kind: "removed",
    };
  });
}

export function ProToolSandboxInspector({
  toolName = "query_metrics",
  callId = "call_9f4a2c",
  initialArgs = DEFAULT_ARGS,
  baselineLatencyMs = 184,
  baselineRows = DEFAULT_BASELINE_ROWS,
  onReplay,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProToolSandboxInspectorProps) {
  const { spring, reduced } = useProMotion();
  const [internalState, setInternalState] = useState<ToolSandboxState | null>(
    null,
  );
  const effectiveState = internalState ?? state;

  const [argsText, setArgsText] = useState(initialArgs);
  const [simulateTimeout, setSimulateTimeout] = useState(false);
  const [running, setRunning] = useState(false);
  const [liveElapsedMs, setLiveElapsedMs] = useState(0);
  const [timeoutError, setTimeoutError] = useState<string | null>(null);
  const [replayResult, setReplayResult] = useState<ReplayResult>({
    rows: DEFAULT_INITIAL_REPLAY_ROWS,
    latencyMs: 142,
    runIndex: 1,
  });

  const runCounterRef = useRef(1);
  const timersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const tickerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearPendingExecution = useCallback(() => {
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current.clear();
    if (tickerRef.current) {
      clearInterval(tickerRef.current);
      tickerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearPendingExecution();
  }, [clearPendingExecution]);

  const validation = useMemo(() => validateJsonArgs(argsText), [argsText]);
  const lineCount = useMemo(() => Math.max(1, argsText.split("\n").length), [argsText]);

  const diffEntries = useMemo(
    () => computeRowDiff(baselineRows, replayResult.rows),
    [baselineRows, replayResult.rows],
  );

  const diffSummary = useMemo(() => {
    let changed = 0;
    let added = 0;
    let removed = 0;
    for (const d of diffEntries) {
      if (d.kind === "changed") changed += 1;
      else if (d.kind === "added") added += 1;
      else if (d.kind === "removed") removed += 1;
    }
    return { changed, added, removed };
  }, [diffEntries]);

  const executeReplay = useCallback(
    (forceNoTimeout = false) => {
      if (disabled || running || !validation.valid || !validation.parsed) return;
      const shouldTimeout = forceNoTimeout ? false : simulateTimeout;
      if (forceNoTimeout) {
        setSimulateTimeout(false);
      }

      clearPendingExecution();
      setRunning(true);
      setTimeoutError(null);
      setLiveElapsedMs(0);

      const parsedArgs = validation.parsed;
      runCounterRef.current += 1;
      const runIdx = runCounterRef.current;

      const simulatedWallMs = shouldTimeout ? 640 : 320;
      const targetDisplayMs = shouldTimeout ? 3000 : 160;
      const startAt = performance.now();

      tickerRef.current = setInterval(() => {
        const progress = Math.min(1, (performance.now() - startAt) / simulatedWallMs);
        setLiveElapsedMs(Math.round(progress * targetDisplayMs));
      }, 30);

      const timer = setTimeout(() => {
        timersRef.current.delete(timer);
        if (tickerRef.current) {
          clearInterval(tickerRef.current);
          tickerRef.current = null;
        }

        if (shouldTimeout) {
          setLiveElapsedMs(3000);
          setRunning(false);
          setTimeoutError(
            "GATEWAY_TIMEOUT (504): Warehouse query exceeded 3,000ms sandbox deadline.",
          );
          return;
        }

        const finishWithRows = (rows: MetricRow[], latencyMs: number) => {
          setReplayResult({ rows, latencyMs, runIndex: runIdx });
          setLiveElapsedMs(latencyMs);
          setRunning(false);
        };

        if (onReplay) {
          Promise.resolve(onReplay(parsedArgs))
            .then((customRows) => {
              finishWithRows(customRows, 134 + ((runIdx * 17) % 45));
            })
            .catch(() => {
              setRunning(false);
              setTimeoutError("Custom replay handler rejected execution.");
            });
        } else {
          const { rows, latencyMs } = synthesizeReplayRows(parsedArgs, runIdx);
          finishWithRows(rows, latencyMs);
        }
      }, simulatedWallMs);

      timersRef.current.add(timer);
    },
    [
      disabled,
      running,
      validation,
      simulateTimeout,
      clearPendingExecution,
      onReplay,
    ],
  );

  const handleFormatJson = useCallback(() => {
    if (!validation.valid || !validation.parsed || disabled) return;
    setArgsText(JSON.stringify(validation.parsed, null, 2));
  }, [validation, disabled]);

  const handleResetArgs = useCallback(() => {
    if (disabled) return;
    setArgsText(initialArgs);
    setTimeoutError(null);
  }, [disabled, initialArgs]);

  const handleRetryInternal = useCallback(() => {
    if (onRetry) {
      onRetry();
    } else {
      setInternalState("ready");
    }
  }, [onRetry]);

  // Latency gauge math
  const shownLatencyMs = running
    ? liveElapsedMs
    : timeoutError
      ? 3000
      : replayResult.latencyMs;
  const gaugePct = Math.min(100, Math.round((shownLatencyMs / 600) * 100));
  const latencyDeltaPct = Math.round(
    ((replayResult.latencyMs - baselineLatencyMs) /
      Math.max(1, baselineLatencyMs)) *
      100,
  );

  return (
    <section
      aria-label="Tool-call live diff and replay inspector"
      data-disabled={disabled ? "true" : undefined}
      className={`@container flex h-full w-full max-w-full flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      {/* Top Toolbar */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface-3)]"
            style={{ color: "color-mix(in srgb, var(--accent) 82%, var(--fg))" }}
          >
            <TerminalSquare size={11} />
          </span>
          <code className="truncate font-mono text-[11.5px] font-semibold text-[var(--fg)]">
            {toolName}
          </code>
          <span className="hidden rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[9.5px] text-[var(--muted)] @sm:inline">
            {callId}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            disabled={disabled || effectiveState !== "ready"}
            aria-pressed={simulateTimeout}
            onClick={() => {
              setSimulateTimeout((v) => !v);
              setTimeoutError(null);
            }}
            className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[10px] font-medium transition disabled:opacity-45"
            style={
              simulateTimeout
                ? {
                    borderColor: "color-mix(in srgb, #ef4444 42%, transparent)",
                    background: "color-mix(in srgb, #ef4444 14%, transparent)",
                    color: "color-mix(in srgb, #ef4444 74%, var(--fg))",
                  }
                : {
                    borderColor: "var(--border)",
                    background: "var(--surface)",
                    color: "var(--muted)",
                  }
            }
          >
            <TimerOff size={10} />
            <span className="hidden @xs:inline">Simulate Timeout</span>
            <span className="@xs:hidden">Timeout</span>
          </button>

          <button
            type="button"
            disabled={
              disabled ||
              effectiveState !== "ready" ||
              running ||
              !validation.valid
            }
            onClick={() => executeReplay(false)}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10.5px] font-semibold transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
            style={{
              background: "var(--accent)",
              color: "var(--accent-fg)",
            }}
          >
            <Play size={9.5} />
            <span>{running ? "Running…" : "Dry-Run Replay"}</span>
          </button>
        </div>
      </header>

      {effectiveState !== "ready" ? (
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <ProStateView
            kind={effectiveState}
            title={
              effectiveState === "loading"
                ? "Preparing isolated tool sandbox"
                : effectiveState === "empty"
                  ? "No tool call selected"
                  : "Sandbox runtime unavailable"
            }
            detail={
              effectiveState === "error"
                ? "Read-only replica snapshot could not be mounted. Retry to initialize."
                : effectiveState === "empty"
                  ? "Select an agent tool call to inspect arguments and dry-run diffs."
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
        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-[var(--border)] overflow-y-auto @md:grid-cols-2 @md:divide-x @md:divide-y-0">
          {/* Left Pane: Editable JSON Arguments + Line-Level Validation */}
          <div className="flex min-h-0 flex-col p-2.5">
            <div className="mb-1.5 flex items-center justify-between gap-1.5">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                  Arguments
                </span>
                {validation.valid ? (
                  <span
                    role="status"
                    className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 font-mono text-[9.5px] font-medium"
                    style={
                      validation.schemaWarning
                        ? {
                            borderColor:
                              "color-mix(in srgb, #d97706 34%, transparent)",
                            background:
                              "color-mix(in srgb, #d97706 12%, transparent)",
                            color: "color-mix(in srgb, #d97706 74%, var(--fg))",
                          }
                        : {
                            borderColor:
                              "color-mix(in srgb, #10b981 30%, transparent)",
                            background:
                              "color-mix(in srgb, #10b981 12%, transparent)",
                            color: "color-mix(in srgb, #10b981 74%, var(--fg))",
                          }
                    }
                  >
                    <CheckCircle2 size={9} />
                    <span>
                      {validation.schemaWarning ? "Schema warn" : "Valid JSON"}
                    </span>
                  </span>
                ) : (
                  <span
                    role="alert"
                    className="inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 font-mono text-[9.5px] font-medium"
                    style={{
                      borderColor: "color-mix(in srgb, #ef4444 36%, transparent)",
                      background: "color-mix(in srgb, #ef4444 12%, transparent)",
                      color: "color-mix(in srgb, #ef4444 74%, var(--fg))",
                    }}
                  >
                    <XCircle size={9} />
                    <span>Line {validation.errorLine}</span>
                  </span>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  disabled={disabled || !validation.valid}
                  onClick={handleFormatJson}
                  aria-label="Format JSON arguments"
                  title="Prettify JSON"
                  className="rounded p-1 text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--fg)] disabled:opacity-40"
                >
                  <Wand2 size={10} />
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={handleResetArgs}
                  aria-label="Reset JSON arguments to default"
                  title="Reset arguments"
                  className="rounded p-1 text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--fg)] disabled:opacity-40"
                >
                  <RotateCcw size={10} />
                </button>
              </div>
            </div>

            {/* Monospace Editor with Line Gutter */}
            <div
              className="flex min-h-[96px] flex-1 overflow-hidden rounded-xl border bg-[var(--canvas)]/60 font-mono text-[10.5px] leading-[1.55]"
              style={{
                borderColor: validation.valid
                  ? "var(--border)"
                  : "color-mix(in srgb, #ef4444 48%, transparent)",
              }}
            >
              <div
                aria-hidden="true"
                className="shrink-0 select-none border-r border-[var(--border)] bg-[var(--surface-2)]/70 px-2 py-1.5 text-right text-[9.5px] text-[var(--muted-2)]"
              >
                {Array.from({ length: lineCount }, (_, idx) => {
                  const lineNo = idx + 1;
                  const isErr = validation.errorLine === lineNo;
                  return (
                    <div
                      key={lineNo}
                      className="leading-[1.55]"
                      style={
                        isErr
                          ? {
                              color: "color-mix(in srgb, #ef4444 78%, var(--fg))",
                              fontWeight: 700,
                            }
                          : undefined
                      }
                    >
                      {lineNo}
                    </div>
                  );
                })}
              </div>
              <textarea
                aria-label="Editable JSON tool arguments"
                aria-invalid={!validation.valid}
                disabled={disabled}
                spellCheck={false}
                value={argsText}
                onChange={(e) => setArgsText(e.target.value)}
                rows={6}
                className="min-h-[96px] w-full flex-1 resize-none bg-transparent px-2 py-1.5 font-mono text-[10.5px] leading-[1.55] text-[var(--fg)] focus:outline-none disabled:cursor-not-allowed"
              />
            </div>

            {/* Inline Parse / Schema Feedback */}
            {(!validation.valid || validation.schemaWarning) && (
              <p
                role={validation.valid ? "status" : "alert"}
                className="mt-1.5 truncate font-mono text-[9.5px]"
                style={{
                  color: validation.valid
                    ? "color-mix(in srgb, #d97706 74%, var(--fg))"
                    : "color-mix(in srgb, #ef4444 74%, var(--fg))",
                }}
              >
                {validation.valid
                  ? validation.schemaWarning
                  : `Line ${validation.errorLine}: ${validation.errorMessage}`}
              </p>
            )}
          </div>

          {/* Right Pane: Latency Gauge + Side-by-Side Previous vs Replay Diff */}
          <div className="flex min-h-0 flex-col p-2.5">
            {/* Latency Gauge Header */}
            <div className="mb-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/70 px-2.5 py-1.5">
              <div className="mb-1 flex items-center justify-between gap-2 text-[10px]">
                <span className="inline-flex items-center gap-1 font-medium text-[var(--fg-2)]">
                  <Gauge size={10} className="text-[var(--muted)]" />
                  Latency
                </span>
                <span className="font-mono tabular-nums text-[var(--fg)]">
                  <span className="text-[var(--muted)]">
                    Prev {baselineLatencyMs}ms &rarr;{" "}
                  </span>
                  <span
                    style={{
                      color: timeoutError
                        ? "color-mix(in srgb, #ef4444 74%, var(--fg))"
                        : latencyDeltaPct <= 0
                          ? "color-mix(in srgb, #10b981 74%, var(--fg))"
                          : "color-mix(in srgb, #d97706 74%, var(--fg))",
                    }}
                  >
                    {shownLatencyMs}ms
                    {!running && !timeoutError && (
                      <>
                        {" "}
                        ({latencyDeltaPct > 0 ? `+${latencyDeltaPct}%` : `${latencyDeltaPct}%`})
                      </>
                    )}
                  </span>
                </span>
              </div>

              <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
                {/* Baseline marker */}
                <div
                  aria-hidden="true"
                  className="absolute top-0 bottom-0 z-10 w-[2px] bg-[var(--fg)]/45"
                  style={{
                    left: `${Math.min(96, Math.round((baselineLatencyMs / 600) * 100))}%`,
                  }}
                />
                <motion.div
                  className="h-full rounded-full"
                  animate={{ width: `${Math.max(4, gaugePct)}%` }}
                  transition={reduced ? { duration: 0.01 } : spring}
                  style={{
                    background: timeoutError
                      ? "#ef4444"
                      : running
                        ? "var(--accent)"
                        : latencyDeltaPct <= 0
                          ? "#10b981"
                          : "#d97706",
                  }}
                />
              </div>
            </div>

            {/* Timeout Error Recovery Panel OR Side-by-Side Diff */}
            <AnimatePresence mode="wait">
              {timeoutError ? (
                <motion.div
                  key="timeout-recovery"
                  role="alert"
                  initial={reduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={spring}
                  className="flex flex-1 flex-col justify-between gap-2 rounded-xl border p-2.5"
                  style={{
                    borderColor: "color-mix(in srgb, #ef4444 36%, transparent)",
                    background: "color-mix(in srgb, #ef4444 9%, transparent)",
                  }}
                >
                  <div className="space-y-1">
                    <div
                      className="flex items-center gap-1.5 text-[11px] font-semibold"
                      style={{ color: "color-mix(in srgb, #ef4444 76%, var(--fg))" }}
                    >
                      <AlertTriangle size={12} />
                      <span>Replay Timed Out</span>
                    </div>
                    <p className="font-mono text-[10px] leading-relaxed text-[var(--fg-2)]">
                      {timeoutError}
                    </p>
                    <p className="flex items-center gap-1 text-[10px] text-[var(--muted)]">
                      <Clock size={9.5} />
                      Suggested recovery: disable fault injection or reduce row limit.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={disabled || running}
                      onClick={() => executeReplay(true)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-semibold"
                      style={{
                        background: "var(--accent)",
                        color: "var(--accent-fg)",
                      }}
                    >
                      <RotateCcw size={9.5} />
                      <span>Recover &amp; Replay</span>
                    </button>
                    <button
                      type="button"
                      disabled={disabled || running}
                      onClick={() => setTimeoutError(null)}
                      className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[10px] font-medium text-[var(--fg-2)] hover:text-[var(--fg)]"
                    >
                      View Last Diff
                    </button>
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="diff-table"
                  initial={reduced ? { opacity: 0 } : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--canvas)]/45"
                >
                  {/* Diff Column Headers */}
                  <div className="grid grid-cols-[minmax(68px,1fr)_minmax(58px,1fr)_minmax(68px,1.1fr)] items-center gap-1.5 border-b border-[var(--border)] bg-[var(--surface-2)]/80 px-2 py-1 font-mono text-[9px] uppercase tracking-wider text-[var(--muted)]">
                    <span>Field</span>
                    <span>Previous</span>
                    <span>Replay #{replayResult.runIndex}</span>
                  </div>

                  {/* Diff Rows */}
                  <div className="min-h-0 flex-1 divide-y divide-[var(--border)]/70 overflow-y-auto">
                    {diffEntries.map((row) => {
                      const rowBg =
                        row.kind === "added"
                          ? "color-mix(in srgb, #10b981 9%, transparent)"
                          : row.kind === "removed"
                            ? "color-mix(in srgb, #ef4444 9%, transparent)"
                            : row.kind === "changed"
                              ? "color-mix(in srgb, var(--accent) 8%, transparent)"
                              : "transparent";

                      return (
                        <div
                          key={row.key}
                          style={{ background: rowBg }}
                          className="grid grid-cols-[minmax(68px,1fr)_minmax(58px,1fr)_minmax(68px,1.1fr)] items-center gap-1.5 px-2 py-1 font-mono text-[10px]"
                        >
                          <span className="truncate text-[var(--fg-2)]">
                            {row.kind === "added" && (
                              <span
                                className="mr-0.5 font-bold"
                                style={{
                                  color:
                                    "color-mix(in srgb, #10b981 76%, var(--fg))",
                                }}
                              >
                                +
                              </span>
                            )}
                            {row.kind === "removed" && (
                              <span
                                className="mr-0.5 font-bold"
                                style={{
                                  color:
                                    "color-mix(in srgb, #ef4444 76%, var(--fg))",
                                }}
                              >
                                -
                              </span>
                            )}
                            {row.label}
                          </span>

                          <span
                            className={`truncate tabular-nums ${
                              row.kind === "changed" || row.kind === "removed"
                                ? "line-through opacity-65"
                                : "text-[var(--muted)]"
                            }`}
                          >
                            {row.prevValue ?? "—"}
                          </span>

                          <span
                            className="truncate font-semibold tabular-nums"
                            style={{
                              color:
                                row.kind === "added" || row.kind === "changed"
                                  ? "color-mix(in srgb, #10b981 74%, var(--fg))"
                                  : row.kind === "removed"
                                    ? "color-mix(in srgb, #ef4444 74%, var(--fg))"
                                    : "var(--fg)",
                            }}
                          >
                            {row.nextValue ?? "removed"}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Diff Summary Footer */}
                  <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-2)]/60 px-2 py-1 font-mono text-[9.5px] text-[var(--muted)]">
                    <span>
                      {diffSummary.changed} changed &middot; +{diffSummary.added}{" "}
                      &middot; -{diffSummary.removed}
                    </span>
                    <span className="truncate">Read-only sandbox</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}
    </section>
  );
}

export default ProToolSandboxInspector;
