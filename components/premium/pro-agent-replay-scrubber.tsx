"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock,
  Database,
  Pause,
  Play,
  RotateCcw,
  X,
  Zap,
} from "lucide-react";
import {
  ProStateView,
  useControllable,
  useInViewActive,
  useProMotion,
} from "./_shared/motion";

export type SpanStatus = "ok" | "error" | "cached";
export type SpanFilter = "all" | SpanStatus;
export type ReplayScrubberState = "ready" | "loading" | "empty" | "error";

export interface TraceSpan {
  id: string;
  name: string;
  depth: 0 | 1 | 2;
  startMs: number;
  endMs: number;
  selfMs: number;
  status: SpanStatus;
  tokens?: number;
  input: Record<string, string | number | boolean>;
  output: Record<string, string | number | boolean>;
}

export interface ProAgentReplayScrubberProps {
  spans?: TraceSpan[];
  totalDurationMs?: number;
  playheadMs?: number;
  defaultPlayheadMs?: number;
  onPlayheadChange?: (ms: number) => void;
  selectedSpanId?: string | null;
  defaultSelectedSpanId?: string | null;
  onSelectSpan?: (id: string | null) => void;
  state?: ReplayScrubberState;
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

const DEFAULT_SPANS: TraceSpan[] = [
  {
    id: "sp-orchestrate",
    name: "orchestrate",
    depth: 0,
    startMs: 0,
    endMs: 2400,
    selfMs: 118,
    status: "ok",
    tokens: 1840,
    input: { goal: "Quarterly net MRR cohort", maxRetries: 2, budgetMs: 3000 },
    output: { verdict: "completed", spansExecuted: 7, recoveredErrors: 1 },
  },
  {
    id: "sp-retrieve",
    name: "retrieve_docs",
    depth: 1,
    startMs: 90,
    endMs: 520,
    selfMs: 430,
    status: "cached",
    tokens: 310,
    input: { index: "warehouse_docs_v4", topK: 6, hybrid: true },
    output: { cacheHit: true, docs: 6, similarityP95: 0.91 },
  },
  {
    id: "sp-plan",
    name: "plan_steps",
    depth: 1,
    startMs: 540,
    endMs: 1060,
    selfMs: 520,
    status: "ok",
    tokens: 460,
    input: { contextChunks: 6, plannerModel: "sonnet-4.5" },
    output: { steps: 3, primaryTool: "exec_tool_sql", fallback: "verify_schema" },
  },
  {
    id: "sp-exec-sql",
    name: "exec_tool_sql",
    depth: 2,
    startMs: 1090,
    endMs: 1490,
    selfMs: 400,
    status: "error",
    input: { table: "mrr_snapshots", column: "mrr_cents", window: "90d" },
    output: { code: "42703", error: 'column "mrr_cents" does not exist' },
  },
  {
    id: "sp-verify-schema",
    name: "verify_schema",
    depth: 2,
    startMs: 1510,
    endMs: 1760,
    selfMs: 250,
    status: "cached",
    input: { relation: "public.mrr_snapshots", source: "pg_catalog" },
    output: { cacheHit: true, matchedColumn: "net_mrr_cents", columns: 12 },
  },
  {
    id: "sp-retry-query",
    name: "retry_query",
    depth: 2,
    startMs: 1780,
    endMs: 2110,
    selfMs: 330,
    status: "ok",
    input: { table: "mrr_snapshots", column: "net_mrr_cents", limit: 48 },
    output: { rows: 48, scanMs: 284, checksum: "sha256:9d4f2" },
  },
  {
    id: "sp-synthesize",
    name: "synthesize",
    depth: 1,
    startMs: 2130,
    endMs: 2390,
    selfMs: 260,
    status: "ok",
    tokens: 1070,
    input: { rows: 48, format: "executive_summary" },
    output: { netMrrDelta: "+14.2%", confidence: 0.97, citedRows: 12 },
  },
];

function getSpanColors(status: SpanStatus) {
  switch (status) {
    case "error":
      return {
        bar: "#ef4444",
        text: "color-mix(in srgb, #ef4444 74%, var(--fg))",
        bg: "color-mix(in srgb, #ef4444 13%, transparent)",
        border: "color-mix(in srgb, #ef4444 34%, transparent)",
        label: "Error",
      };
    case "cached":
      return {
        bar: "#d97706",
        text: "color-mix(in srgb, #d97706 74%, var(--fg))",
        bg: "color-mix(in srgb, #d97706 13%, transparent)",
        border: "color-mix(in srgb, #d97706 34%, transparent)",
        label: "Cached",
      };
    default:
      return {
        bar: "#10b981",
        text: "color-mix(in srgb, #10b981 74%, var(--fg))",
        bg: "color-mix(in srgb, #10b981 13%, transparent)",
        border: "color-mix(in srgb, #10b981 30%, transparent)",
        label: "OK",
      };
  }
}

export function ProAgentReplayScrubber({
  spans = DEFAULT_SPANS,
  totalDurationMs = 2400,
  playheadMs,
  defaultPlayheadMs = 1280,
  onPlayheadChange,
  selectedSpanId,
  defaultSelectedSpanId = null,
  onSelectSpan,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProAgentReplayScrubberProps) {
  const { spring, reduced } = useProMotion();
  const rootRef = useRef<HTMLElement | null>(null);
  const inView = useInViewActive(rootRef);

  const [internalState, setInternalState] = useState<ReplayScrubberState | null>(
    null,
  );
  const effectiveState = internalState ?? state;

  const [cursorMs, setCursorMs] = useControllable<number>(
    playheadMs,
    defaultPlayheadMs,
    onPlayheadChange,
  );
  const [selectedId, setSelectedId] = useControllable<string | null>(
    selectedSpanId,
    defaultSelectedSpanId,
    onSelectSpan,
  );

  const [filter, setFilter] = useState<SpanFilter>("all");
  const [playing, setPlaying] = useState(false);
  const [ioTab, setIoTab] = useState<"input" | "output">("output");

  const cursorRef = useRef(cursorMs);
  useEffect(() => {
    cursorRef.current = cursorMs;
  }, [cursorMs]);

  // Smooth RAF playhead replay
  useEffect(() => {
    if (!playing || disabled || !inView || effectiveState !== "ready") return;
    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(64, now - lastTs);
      lastTs = now;
      const next = cursorRef.current + dt * 0.72;
      if (next >= totalDurationMs) {
        setCursorMs(totalDurationMs);
        setPlaying(false);
        return;
      }
      setCursorMs(Math.round(next));
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [playing, disabled, inView, effectiveState, totalDurationMs, setCursorMs]);

  const counts = useMemo(() => {
    return {
      all: spans.length,
      ok: spans.filter((s) => s.status === "ok").length,
      error: spans.filter((s) => s.status === "error").length,
      cached: spans.filter((s) => s.status === "cached").length,
    };
  }, [spans]);

  const visibleSpans = useMemo(() => {
    if (filter === "all") return spans;
    return spans.filter((s) => s.status === filter);
  }, [spans, filter]);

  const activeSpanIds = useMemo(() => {
    const set = new Set<string>();
    for (const sp of spans) {
      if (cursorMs >= sp.startMs && cursorMs <= sp.endMs) {
        set.add(sp.id);
      }
    }
    return set;
  }, [spans, cursorMs]);

  const selectedSpan = useMemo(
    () => spans.find((s) => s.id === selectedId) ?? null,
    [spans, selectedId],
  );

  const playheadPct = Math.min(
    100,
    Math.max(0, (cursorMs / Math.max(1, totalDurationMs)) * 100),
  );

  const handleTogglePlay = useCallback(() => {
    if (disabled) return;
    if (!playing && cursorRef.current >= totalDurationMs) {
      setCursorMs(0);
    }
    setPlaying((p) => !p);
  }, [disabled, playing, totalDurationMs, setCursorMs]);

  const handleScrubTrackClick = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      if (disabled) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      setPlaying(false);
      setCursorMs(Math.round(ratio * totalDurationMs));
    },
    [disabled, totalDurationMs, setCursorMs],
  );

  const handleRetryInternal = useCallback(() => {
    if (onRetry) {
      onRetry();
    } else {
      setInternalState("ready");
    }
  }, [onRetry]);

  const filterItems: { id: SpanFilter; label: string; count: number }[] = [
    { id: "all", label: "All", count: counts.all },
    { id: "ok", label: "OK", count: counts.ok },
    { id: "error", label: "Error", count: counts.error },
    { id: "cached", label: "Cached", count: counts.cached },
  ];

  return (
    <section
      ref={rootRef}
      aria-label="Agent run trace and time-travel scrubber"
      data-disabled={disabled ? "true" : undefined}
      className={`@container flex h-full w-full max-w-full flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      {/* Header + Filter Pills */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-2">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface-3)]"
            style={{ color: "color-mix(in srgb, var(--accent) 82%, var(--fg))" }}
          >
            <Activity size={11} />
          </span>
          <span className="truncate text-[11.5px] font-semibold tracking-tight text-[var(--fg)]">
            Run Trace
          </span>
          <span className="hidden rounded-full border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[9.5px] tabular-nums text-[var(--muted)] @xs:inline">
            {activeSpanIds.size} active
          </span>
        </div>

        {/* Status Filter Pills */}
        <div
          role="tablist"
          aria-label="Filter trace spans by status"
          className="flex shrink-0 items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0.5"
        >
          {filterItems.map((item) => {
            const selected = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                disabled={disabled || effectiveState !== "ready"}
                aria-selected={selected}
                onClick={() => setFilter(item.id)}
                className={`relative rounded-md px-1.5 py-0.5 text-[10px] font-medium transition ${
                  selected
                    ? "bg-[var(--surface-3)] text-[var(--fg)]"
                    : "text-[var(--muted)] hover:text-[var(--fg)]"
                }`}
              >
                <span>{item.label}</span>
                <span className="ml-0.5 font-mono text-[9px] opacity-70">
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      {effectiveState !== "ready" ? (
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <ProStateView
            kind={effectiveState}
            title={
              effectiveState === "loading"
                ? "Streaming OpenTelemetry spans"
                : effectiveState === "empty"
                  ? "No trace spans recorded"
                  : "Trace collector unreachable"
            }
            detail={
              effectiveState === "error"
                ? "OTLP ingest timed out while loading run_8a3c. Retry to fetch cached trace."
                : effectiveState === "empty"
                  ? "Trigger an agent run to inspect waterfall latency and payloads."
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
          {/* Time-Travel Scrubber Control Bar */}
          <div className="flex shrink-0 items-center gap-2 border-b border-[var(--border)] bg-[var(--canvas)]/45 px-3 py-1.5">
            <button
              type="button"
              disabled={disabled}
              onClick={handleTogglePlay}
              aria-label={playing ? "Pause trace replay" : "Play trace replay"}
              className="inline-flex h-6 shrink-0 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-[10px] font-semibold text-[var(--fg)] transition hover:border-[var(--border-hi)] disabled:opacity-45"
            >
              {playing ? <Pause size={9.5} /> : <Play size={9.5} />}
              <span className="hidden @xs:inline">
                {playing ? "Pause" : "Replay"}
              </span>
            </button>

            <input
              type="range"
              min={0}
              max={totalDurationMs}
              step={10}
              disabled={disabled}
              value={cursorMs}
              aria-label="Time-travel replay playhead in milliseconds"
              aria-valuetext={`${cursorMs} milliseconds of ${totalDurationMs} milliseconds`}
              onChange={(e) => {
                setPlaying(false);
                setCursorMs(Number(e.target.value));
              }}
              className="nudge-range h-1.5 min-w-0 flex-1 cursor-pointer"
            />

            <span className="shrink-0 font-mono text-[10px] tabular-nums text-[var(--fg-2)]">
              <span style={{ color: "color-mix(in srgb, var(--accent) 85%, var(--fg))" }}>
                {cursorMs}ms
              </span>
              <span className="text-[var(--muted)]"> / {totalDurationMs}ms</span>
            </span>

            {cursorMs > 0 && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  setPlaying(false);
                  setCursorMs(0);
                }}
                aria-label="Reset playhead to 0 milliseconds"
                className="shrink-0 rounded p-0.5 text-[var(--muted)] transition hover:text-[var(--fg)]"
              >
                <RotateCcw size={10} />
              </button>
            )}
          </div>

          {/* Waterfall Flamegraph List */}
          <div className="min-h-0 flex-1 overflow-y-auto px-2.5 py-1.5">
            {/* Timeline Ruler */}
            <div className="mb-1 grid grid-cols-[minmax(96px,36%)_minmax(0,1fr)] items-center gap-2 px-1 font-mono text-[9px] text-[var(--muted)]">
              <span>Span ({visibleSpans.length})</span>
              <div
                onClick={handleScrubTrackClick}
                className="relative flex cursor-ew-resize justify-between select-none"
                title="Click anywhere on timeline to jump playhead"
              >
                <span>0ms</span>
                <span>{Math.round(totalDurationMs / 2)}ms</span>
                <span>{totalDurationMs}ms</span>
              </div>
            </div>

            <div className="relative space-y-1">
              {visibleSpans.map((span) => {
                const colors = getSpanColors(span.status);
                const isActive = activeSpanIds.has(span.id);
                const isDone = cursorMs > span.endMs;
                const isSelected = selectedId === span.id;
                const leftPct = (span.startMs / Math.max(1, totalDurationMs)) * 100;
                const widthPct = Math.max(
                  2.5,
                  ((span.endMs - span.startMs) / Math.max(1, totalDurationMs)) *
                    100,
                );
                const durationMs = span.endMs - span.startMs;

                // Progress within active bar up to playhead
                const filledInsidePct = isDone
                  ? 100
                  : isActive
                    ? Math.min(
                        100,
                        Math.max(
                          6,
                          ((cursorMs - span.startMs) / Math.max(1, durationMs)) *
                            100,
                        ),
                      )
                    : 0;

                return (
                  <button
                    key={span.id}
                    type="button"
                    disabled={disabled}
                    aria-pressed={isSelected}
                    aria-label={`${span.name}, ${colors.label}, ${durationMs}ms, ${
                      isActive ? "active at playhead" : isDone ? "completed" : "pending"
                    }`}
                    onClick={() =>
                      setSelectedId(isSelected ? null : span.id)
                    }
                    className={`group grid w-full grid-cols-[minmax(96px,36%)_minmax(0,1fr)] items-center gap-2 rounded-lg border px-1.5 py-1 text-left transition ${
                      isSelected
                        ? "border-[var(--border-hi)] bg-[var(--surface-3)]/80"
                        : isActive
                          ? "border-[var(--accent)]/40 bg-[var(--accent-soft)]/55"
                          : "border-transparent hover:border-[var(--border)] hover:bg-[var(--surface-2)]/70"
                    }`}
                  >
                    {/* Span Name + Nesting Indent */}
                    <div
                      className="flex min-w-0 items-center gap-1"
                      style={{ paddingLeft: `${span.depth * 8}px` }}
                    >
                      {span.status === "error" ? (
                        <AlertCircle
                          size={9.5}
                          className="shrink-0"
                          style={{ color: colors.text }}
                        />
                      ) : span.status === "cached" ? (
                        <Zap
                          size={9.5}
                          className="shrink-0"
                          style={{ color: colors.text }}
                        />
                      ) : (
                        <CheckCircle2
                          size={9.5}
                          className="shrink-0"
                          style={{ color: colors.text }}
                        />
                      )}
                      <span
                        className={`truncate font-mono text-[10px] ${
                          isActive
                            ? "font-semibold text-[var(--fg)]"
                            : "text-[var(--fg-2)]"
                        }`}
                      >
                        {span.name}
                      </span>
                    </div>

                    {/* Horizontal Waterfall Bar + Playhead Hairline */}
                    <div className="relative h-4 w-full rounded bg-[var(--surface-2)]/90">
                      {/* Span Bar */}
                      <div
                        className="absolute top-0.5 bottom-0.5 overflow-hidden rounded-[4px] border transition-opacity"
                        style={{
                          left: `${leftPct}%`,
                          width: `${widthPct}%`,
                          borderColor: isActive ? colors.bar : colors.border,
                          background: colors.bg,
                          opacity: isActive || isDone ? 1 : 0.42,
                          boxShadow: isActive
                            ? `0 0 0 1px ${colors.bar}`
                            : undefined,
                        }}
                      >
                        {/* Elapsed fill inside bar */}
                        <div
                          className="h-full transition-all duration-75"
                          style={{
                            width: `${filledInsidePct}%`,
                            background: colors.bar,
                            opacity: isActive ? 0.55 : 0.34,
                          }}
                        />
                      </div>

                      {/* Duration micro label */}
                      <span className="pointer-events-none absolute top-1/2 right-1 -translate-y-1/2 font-mono text-[8.5px] tabular-nums text-[var(--muted)]">
                        {durationMs}ms
                      </span>

                      {/* Synced Playhead Hairline */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-0.5 -bottom-0.5 w-[1.5px]"
                        style={{
                          left: `${playheadPct}%`,
                          background: "var(--accent)",
                        }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Click-to-Inspect Span Payload Drawer */}
          <AnimatePresence initial={false}>
            {selectedSpan && (
              <motion.div
                key={selectedSpan.id}
                initial={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={reduced ? { opacity: 0 } : { height: 0, opacity: 0 }}
                transition={spring}
                className="shrink-0 overflow-hidden border-t border-[var(--border)] bg-[var(--surface-2)]"
              >
                <div className="space-y-1.5 px-3 py-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <Database size={10} className="shrink-0 text-[var(--muted)]" />
                      <code className="truncate font-mono text-[10.5px] font-semibold text-[var(--fg)]">
                        {selectedSpan.name}
                      </code>
                      <span
                        className="rounded-full border px-1.5 py-0.5 font-mono text-[9px] font-medium"
                        style={{
                          background: getSpanColors(selectedSpan.status).bg,
                          borderColor: getSpanColors(selectedSpan.status).border,
                          color: getSpanColors(selectedSpan.status).text,
                        }}
                      >
                        {getSpanColors(selectedSpan.status).label}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <div className="inline-flex rounded-md border border-[var(--border)] bg-[var(--surface)] p-0.5 text-[9.5px]">
                        <button
                          type="button"
                          onClick={() => setIoTab("input")}
                          className={`rounded px-1.5 py-0.5 font-medium ${
                            ioTab === "input"
                              ? "bg-[var(--surface-3)] text-[var(--fg)]"
                              : "text-[var(--muted)]"
                          }`}
                        >
                          Input
                        </button>
                        <button
                          type="button"
                          onClick={() => setIoTab("output")}
                          className={`rounded px-1.5 py-0.5 font-medium ${
                            ioTab === "output"
                              ? "bg-[var(--surface-3)] text-[var(--fg)]"
                              : "text-[var(--muted)]"
                          }`}
                        >
                          Output
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedId(null)}
                        aria-label="Close span inspector"
                        className="rounded p-0.5 text-[var(--muted)] hover:text-[var(--fg)]"
                      >
                        <X size={11} />
                      </button>
                    </div>
                  </div>

                  {/* Latency Breakdown Strip */}
                  <div className="flex flex-wrap items-center gap-2 font-mono text-[9.5px] text-[var(--muted)]">
                    <span className="inline-flex items-center gap-1">
                      <Clock size={9} />
                      Total: {selectedSpan.endMs - selectedSpan.startMs}ms
                    </span>
                    <span>Self: {selectedSpan.selfMs}ms</span>
                    <span>
                      Share:{" "}
                      {Math.round(
                        ((selectedSpan.endMs - selectedSpan.startMs) /
                          Math.max(1, totalDurationMs)) *
                          100,
                      )}
                      %
                    </span>
                    {selectedSpan.tokens !== undefined && (
                      <span>Tokens: {selectedSpan.tokens}</span>
                    )}
                  </div>

                  {/* Structured JSON Payload */}
                  <pre className="max-h-[76px] overflow-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1.5 font-mono text-[9.5px] leading-[1.45] text-[var(--fg-2)]">
                    <code>
                      {JSON.stringify(
                        ioTab === "input"
                          ? selectedSpan.input
                          : selectedSpan.output,
                        null,
                        2,
                      )}
                    </code>
                  </pre>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}
    </section>
  );
}

export default ProAgentReplayScrubber;
