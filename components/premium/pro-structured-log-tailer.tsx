"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type UIEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertCircle,
  ArrowDown,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Lock,
  Pause,
  Play,
  Regex,
  Terminal,
  Unlock,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useInViewActive,
  useProMotion,
} from "./_shared/motion";

export type LogSeverity = "DEBUG" | "INFO" | "WARN" | "ERR";

export interface StructuredLogEntry {
  id: string;
  seq: number;
  timestamp: string;
  severity: LogSeverity;
  service: string;
  message: string;
  latencyMs: number;
  traceId: string;
  payload: Record<string, unknown>;
}

export interface ProStructuredLogTailerProps {
  title?: string;
  logs?: StructuredLogEntry[];
  defaultLogs?: StructuredLogEntry[];
  playing?: boolean;
  defaultPlaying?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  initialQuery?: string;
  streamIntervalMs?: number;
  maxBufferSize?: number;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

const SEVERITY_ORDER: LogSeverity[] = ["DEBUG", "INFO", "WARN", "ERR"];

const SEVERITY_STYLES: Record<
  LogSeverity,
  { hex: string; short: string }
> = {
  DEBUG: { hex: "#8a8a90", short: "DBG" },
  INFO: { hex: "#0ea5e9", short: "INF" },
  WARN: { hex: "#f59e0b", short: "WRN" },
  ERR: { hex: "#e11d48", short: "ERR" },
};

interface StreamTemplate {
  severity: LogSeverity;
  service: string;
  message: string;
  latencyMs: number;
  payload: Record<string, unknown>;
}

const STREAM_TEMPLATES: StreamTemplate[] = [
  {
    severity: "INFO",
    service: "api-gw",
    message: "POST /v2/completions 200 OK · edge cache warm",
    latencyMs: 38,
    payload: {
      http: { method: "POST", path: "/v2/completions", status: 200, tls: "1.3" },
      pop: "sfo-01",
      cache: { hit: true, ttlSec: 240 },
    },
  },
  {
    severity: "DEBUG",
    service: "auth-edge",
    message: "JWKS signature verified via in-memory key ring",
    latencyMs: 3,
    payload: {
      kid: "rsa-2026-q4",
      tenant: "org_94f2a",
      scopes: ["infer:read", "stream:write"],
    },
  },
  {
    severity: "WARN",
    service: "pg-prim",
    message: "Connection pool saturation at 84% (42/50 active)",
    latencyMs: 112,
    payload: {
      pool: { active: 42, idle: 8, max: 50, waitQueue: 4 },
      query: { fingerprint: "SELECT * FROM usage_ledger WHERE org_id = $1", rows: 128 },
    },
  },
  {
    severity: "INFO",
    service: "ml-infer",
    message: "Batch token decode flushed 16 sequences @ 94 tok/s",
    latencyMs: 146,
    payload: {
      gpu: { device: "h100-03", kvCachePct: 61.4, tempC: 67 },
      tokens: { prompt: 3420, generated: 612 },
    },
  },
  {
    severity: "ERR",
    service: "billing",
    message: "Stripe webhook timeout after 3000ms (retry 2/4 scheduled)",
    latencyMs: 3004,
    payload: {
      error: { code: "ETIMEDOUT", retryable: true, attempt: 2, maxAttempts: 4 },
      invoice: { id: "inv_8831a", amountUsd: 420.0, currency: "USD" },
    },
  },
  {
    severity: "DEBUG",
    service: "redis-hot",
    message: "Sliding window counter pipeline committed (8 keys)",
    latencyMs: 2,
    payload: {
      shard: "cluster-b2",
      ops: ["INCRBY", "PEXPIRE"],
      hitRatio: 0.992,
    },
  },
  {
    severity: "INFO",
    service: "order-svc",
    message: "Idempotency key committed · event published to kafka",
    latencyMs: 24,
    payload: {
      kafka: { topic: "orders.v3", partition: 4, offset: 910442 },
      orderId: "ord_7741c",
    },
  },
  {
    severity: "WARN",
    service: "ws-mux",
    message: "Client socket slow consumer detected — dropping stale delta",
    latencyMs: 89,
    payload: {
      socket: { connId: "ws_519a", bufferedBytes: 262144, region: "fra-02" },
      action: "coalesce_frame",
    },
  },
  {
    severity: "ERR",
    service: "api-gw",
    message: "503 upstream circuit open for billing-api (cooldown 15s)",
    latencyMs: 412,
    payload: {
      circuit: { upstream: "billing-api", state: "OPEN", errorRatePct: 28.4 },
      fallback: "queued_async_ledger",
    },
  },
  {
    severity: "INFO",
    service: "click-olap",
    message: "Micro-batch insert merged 4,096 telemetry spans",
    latencyMs: 51,
    payload: {
      table: "otel_traces_v2",
      rows: 4096,
      compressionRatio: 6.4,
    },
  },
];

function formatVirtualTime(baseMs: number): string {
  const totalSec = Math.floor(baseMs / 1000);
  const ms = baseMs % 1000;
  const hrs = (14 + Math.floor(totalSec / 3600)) % 24;
  const mins = (21 + Math.floor((totalSec % 3600) / 60)) % 60;
  const secs = totalSec % 60;
  const p2 = (n: number) => String(n).padStart(2, "0");
  const p3 = (n: number) => String(n).padStart(3, "0");
  return `${p2(hrs)}:${p2(mins)}:${p2(secs)}.${p3(ms)}`;
}

function createLogEntry(seq: number): StructuredLogEntry {
  const tpl = STREAM_TEMPLATES[(seq - 1) % STREAM_TEMPLATES.length];
  const jitter = ((seq * 17) % 19) - 7;
  const hexTrace = ((seq * 2654435761) >>> 0).toString(16).padStart(8, "0");
  return {
    id: `log-${seq}`,
    seq,
    timestamp: formatVirtualTime(seq * 837 + ((seq * 41) % 211)),
    severity: tpl.severity,
    service: tpl.service,
    message: tpl.message,
    latencyMs: Math.max(1, tpl.latencyMs + jitter),
    traceId: `tr_${hexTrace}`,
    payload: {
      seq,
      traceId: `tr_${hexTrace}`,
      service: tpl.service,
      latencyMs: Math.max(1, tpl.latencyMs + jitter),
      ...tpl.payload,
    },
  };
}

export const DEFAULT_LOG_ENTRIES: StructuredLogEntry[] = Array.from(
  { length: 36 },
  (_, i) => createLogEntry(i + 1),
);

function highlightMatches(text: string, patternSource: string | null): ReactNode {
  if (!patternSource) return text;
  const parts: ReactNode[] = [];
  const cloned = new RegExp(patternSource, "gi");
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let safety = 0;

  while ((match = cloned.exec(text)) !== null && safety < 64) {
    safety += 1;
    const start = match.index;
    const matchedStr = match[0];
    if (matchedStr.length === 0) {
      cloned.lastIndex += 1;
      continue;
    }
    if (start > lastIndex) {
      parts.push(text.slice(lastIndex, start));
    }
    parts.push(
      <mark
        key={`${start}-${safety}`}
        className="rounded-xs bg-[var(--accent)]/25 px-0.5 text-[var(--fg)] ring-1 ring-[var(--accent)]/45"
      >
        {matchedStr}
      </mark>,
    );
    lastIndex = start + matchedStr.length;
  }

  if (parts.length === 0) return text;
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts;
}

function countVisibleJsonLines(
  value: unknown,
  path: string,
  foldedPaths: Set<string>,
): number {
  if (value === null || typeof value !== "object") return 1;
  if (foldedPaths.has(path)) return 1;
  const entries = Array.isArray(value)
    ? value.map((v, i) => [String(i), v] as const)
    : Object.entries(value as Record<string, unknown>);
  let total = 2; // opening + closing brace
  for (const [k, v] of entries) {
    total += countVisibleJsonLines(v, `${path}.${k}`, foldedPaths);
  }
  return total;
}

function JsonNodeView({
  label,
  value,
  path,
  depth,
  foldedPaths,
  onToggleFold,
}: {
  label?: string;
  value: unknown;
  path: string;
  depth: number;
  foldedPaths: Set<string>;
  onToggleFold: (path: string) => void;
}) {
  const indent = depth * 12;

  if (value === null) {
    return (
      <div style={{ paddingLeft: indent }} className="leading-[17px]">
        {label !== undefined && (
          <span className="text-[var(--fg-2)]">&quot;{label}&quot;: </span>
        )}
        <span className="text-[var(--muted)]">null</span>
      </div>
    );
  }

  if (typeof value === "boolean") {
    return (
      <div style={{ paddingLeft: indent }} className="leading-[17px]">
        {label !== undefined && (
          <span className="text-[var(--fg-2)]">&quot;{label}&quot;: </span>
        )}
        <span style={{ color: "color-mix(in srgb, #a855f7 75%, var(--fg))" }}>
          {String(value)}
        </span>
      </div>
    );
  }

  if (typeof value === "number") {
    return (
      <div style={{ paddingLeft: indent }} className="leading-[17px]">
        {label !== undefined && (
          <span className="text-[var(--fg-2)]">&quot;{label}&quot;: </span>
        )}
        <span style={{ color: "color-mix(in srgb, #0ea5e9 75%, var(--fg))" }}>
          {value}
        </span>
      </div>
    );
  }

  if (typeof value === "string") {
    return (
      <div style={{ paddingLeft: indent }} className="truncate leading-[17px]">
        {label !== undefined && (
          <span className="text-[var(--fg-2)]">&quot;{label}&quot;: </span>
        )}
        <span style={{ color: "color-mix(in srgb, #10b981 70%, var(--fg))" }}>
          &quot;{value}&quot;
        </span>
      </div>
    );
  }

  const isArray = Array.isArray(value);
  const entries = isArray
    ? value.map((v, i) => [String(i), v] as const)
    : Object.entries(value as Record<string, unknown>);
  const isFolded = foldedPaths.has(path);
  const openBracket = isArray ? "[" : "{";
  const closeBracket = isArray ? "]" : "}";

  return (
    <div>
      <div
        style={{ paddingLeft: indent }}
        className="flex items-center leading-[17px]"
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFold(path);
          }}
          aria-expanded={!isFolded}
          aria-label={`${isFolded ? "Expand" : "Collapse"} JSON field ${label ?? "root"}`}
          className="mr-1 inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded text-[var(--muted)] hover:bg-[var(--surface-3)] hover:text-[var(--fg)]"
        >
          {isFolded ? (
            <ChevronRight size={10} aria-hidden="true" />
          ) : (
            <ChevronDown size={10} aria-hidden="true" />
          )}
        </button>
        {label !== undefined && (
          <span className="text-[var(--fg-2)]">&quot;{label}&quot;: </span>
        )}
        <span className="text-[var(--muted)]">{openBracket}</span>
        {isFolded && (
          <span className="mx-1 rounded bg-[var(--surface-3)] px-1 text-[9px] text-[var(--muted)]">
            {entries.length} {entries.length === 1 ? "item" : "items"}
          </span>
        )}
        {isFolded && <span className="text-[var(--muted)]">{closeBracket}</span>}
      </div>

      {!isFolded && (
        <>
          {entries.map(([k, v]) => (
            <JsonNodeView
              key={k}
              label={isArray ? undefined : k}
              value={v}
              path={`${path}.${k}`}
              depth={depth + 1}
              foldedPaths={foldedPaths}
              onToggleFold={onToggleFold}
            />
          ))}
          <div
            style={{ paddingLeft: indent + 16 }}
            className="leading-[17px] text-[var(--muted)]"
          >
            {closeBracket}
          </div>
        </>
      )}
    </div>
  );
}

const ROW_BASE_HEIGHT = 28;
const JSON_LINE_HEIGHT = 17;
const JSON_PANEL_CHROME = 36;
const OVERSCAN = 6;

export function ProStructuredLogTailer({
  title = "Structured Live Log Tailer",
  logs,
  defaultLogs = DEFAULT_LOG_ENTRIES,
  playing,
  defaultPlaying = true,
  onPlayingChange,
  initialQuery = "",
  streamIntervalMs = 1200,
  maxBufferSize = 220,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProStructuredLogTailerProps) {
  const { snappy, reduced } = useProMotion();

  const shellRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isInView = useInViewActive(shellRef, "120px");

  const [isPlaying, setIsPlaying] = useControllable<boolean>(
    playing,
    defaultPlaying,
    onPlayingChange,
  );

  const [internalLogs, setInternalLogs] = useState<StructuredLogEntry[]>(
    () => defaultLogs,
  );
  const allLogs = logs ?? internalLogs;
  const seqRef = useRef(
    defaultLogs.reduce((max, item) => Math.max(max, item.seq), 0),
  );

  const [enabledSeverities, setEnabledSeverities] = useState<
    Record<LogSeverity, boolean>
  >({
    DEBUG: true,
    INFO: true,
    WARN: true,
    ERR: true,
  });

  const [query, setQuery] = useState(initialQuery);
  const [autoScrollLock, setAutoScrollLock] = useState(true);
  const [unseenCount, setUnseenCount] = useState(0);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [foldedPaths, setFoldedPaths] = useState<Set<string>>(() => new Set());
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Virtualization scroll metrics
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(200);

  const autoScrollLockRef = useRef(autoScrollLock);
  useEffect(() => {
    autoScrollLockRef.current = autoScrollLock;
  }, [autoScrollLock]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Measure virtualized scroll viewport
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const syncHeight = () => {
      const h = Math.max(120, vp.clientHeight);
      setViewportHeight((prev) => (Math.abs(prev - h) >= 1 ? h : prev));
    };
    syncHeight();
    const ro = new ResizeObserver(syncHeight);
    ro.observe(vp);
    return () => ro.disconnect();
  }, [state]);

  // Live deterministic streaming interval (paused offscreen, paused when controlled logs provided)
  useEffect(() => {
    if (
      state !== "ready" ||
      disabled ||
      !isPlaying ||
      !isInView ||
      logs !== undefined
    ) {
      return;
    }

    const id = setInterval(() => {
      seqRef.current += 1;
      const nextEntry = createLogEntry(seqRef.current);
      setInternalLogs((prev) => {
        const appended = [...prev, nextEntry];
        return appended.length > maxBufferSize
          ? appended.slice(appended.length - maxBufferSize)
          : appended;
      });
      if (!autoScrollLockRef.current) {
        setUnseenCount((c) => c + 1);
      }
    }, Math.max(350, streamIntervalMs));

    return () => clearInterval(id);
  }, [disabled, isInView, isPlaying, logs, maxBufferSize, state, streamIntervalMs]);

  // Safe regex compilation with try/catch validation
  const regexState = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      return { source: null as string | null, error: null as string | null };
    }
    try {
      new RegExp(trimmed, "i");
      return { source: trimmed, error: null as string | null };
    } catch (err) {
      return {
        source: null as string | null,
        error: err instanceof Error ? err.message : "Invalid regular expression",
      };
    }
  }, [query]);

  // Severity counts across full buffer
  const severityCounts = useMemo(() => {
    const counts: Record<LogSeverity, number> = {
      DEBUG: 0,
      INFO: 0,
      WARN: 0,
      ERR: 0,
    };
    for (const item of allLogs) counts[item.severity] += 1;
    return counts;
  }, [allLogs]);

  // Filtered log entries
  const filteredLogs = useMemo(() => {
    const matcher = regexState.source ? new RegExp(regexState.source, "i") : null;
    return allLogs.filter((entry) => {
      if (!enabledSeverities[entry.severity]) return false;
      if (!matcher) return true;
      return (
        matcher.test(entry.message) ||
        matcher.test(entry.service) ||
        matcher.test(entry.traceId)
      );
    });
  }, [allLogs, enabledSeverities, regexState.source]);

  // Cumulative row heights for dynamic-height virtualized windowing
  const layout = useMemo(() => {
    const offsets: number[] = new Array(filteredLogs.length);
    const heights: number[] = new Array(filteredLogs.length);
    let y = 0;
    for (let i = 0; i < filteredLogs.length; i++) {
      const entry = filteredLogs[i];
      offsets[i] = y;
      let h = ROW_BASE_HEIGHT;
      if (expandedIds.has(entry.id)) {
        const lines = countVisibleJsonLines(
          entry.payload,
          entry.id,
          foldedPaths,
        );
        h += JSON_PANEL_CHROME + lines * JSON_LINE_HEIGHT;
      }
      heights[i] = h;
      y += h;
    }
    return { offsets, heights, totalHeight: y };
  }, [expandedIds, filteredLogs, foldedPaths]);

  // Keep pinned to live tail when Auto-Scroll Lock is engaged
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp || !autoScrollLock) return;
    const maxScroll = Math.max(0, layout.totalHeight - vp.clientHeight);
    vp.scrollTop = maxScroll;
  }, [autoScrollLock, layout.totalHeight]);

  // Binary search visible window range
  const visibleRange = useMemo(() => {
    const count = filteredLogs.length;
    if (count === 0) return { start: 0, end: -1 };

    let lo = 0;
    let hi = count - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (layout.offsets[mid] + layout.heights[mid] < scrollTop) {
        lo = mid + 1;
      } else {
        hi = mid;
      }
    }
    const start = Math.max(0, lo - OVERSCAN);
    const maxY = scrollTop + viewportHeight;
    let end = lo;
    while (end < count - 1 && layout.offsets[end] < maxY) {
      end += 1;
    }
    end = Math.min(count - 1, end + OVERSCAN);
    return { start, end };
  }, [filteredLogs.length, layout.heights, layout.offsets, scrollTop, viewportHeight]);

  const handleViewportScroll = useCallback((e: UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    setScrollTop(el.scrollTop);
    const distanceFromBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom > 34) {
      setAutoScrollLock(false);
    } else if (distanceFromBottom <= 8) {
      setAutoScrollLock(true);
      setUnseenCount(0);
    }
  }, []);

  const jumpToLiveTail = useCallback(() => {
    const vp = viewportRef.current;
    setAutoScrollLock(true);
    setUnseenCount(0);
    if (vp) {
      vp.scrollTop = vp.scrollHeight;
      setScrollTop(vp.scrollTop);
    }
  }, []);

  const toggleSeverity = useCallback((sev: LogSeverity) => {
    setEnabledSeverities((prev) => ({ ...prev, [sev]: !prev[sev] }));
  }, []);

  const toggleRowExpanded = useCallback((id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleFoldPath = useCallback((path: string) => {
    setFoldedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }, []);

  const handleCopyJson = useCallback((entry: StructuredLogEntry) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard
        .writeText(JSON.stringify(entry.payload, null, 2))
        .catch(() => {});
    }
    setCopiedId(entry.id);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedId(null), 1400);
  }, []);

  if (state !== "ready") {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Attaching structured log stream…"
              : state === "error"
                ? "Log ingestion socket closed"
                : "No logs captured yet"
          }
          detail={
            state === "error"
              ? "Tail transport disconnected from collector cluster. Retry to resume stream."
              : state === "empty"
                ? "Incoming structured JSON log events will stream here in real time."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const visibleSlice: number[] = [];
  for (let i = visibleRange.start; i <= visibleRange.end; i++) {
    visibleSlice.push(i);
  }

  return (
    <ProShell
      className={`@container flex h-full min-h-[236px] max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      <div ref={shellRef} className="flex min-h-0 flex-1 flex-col">
        {/* Top Toolbar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-[var(--border)] bg-[var(--surface-2)]/75 px-2.5 py-1.5 @[480px]:px-3 @[480px]:py-2">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--accent-soft)] text-[var(--accent)]">
              <Terminal size={13} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[11.5px] font-semibold tracking-tight text-[var(--fg)] @[480px]:text-[12px]">
                {title}
              </h3>
              <p className="hidden truncate font-mono text-[9.5px] text-[var(--muted)] @[460px]:block">
                {filteredLogs.length}/{allLogs.length} lines · Click any row to fold JSON
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Play / Pause Live Tailing */}
            <button
              type="button"
              aria-pressed={isPlaying}
              disabled={disabled}
              onClick={() => setIsPlaying((p) => !p)}
              className={`inline-flex h-6 items-center gap-1 rounded-lg border px-2 text-[10px] font-semibold transition-colors ${
                isPlaying
                  ? "border-emerald-500/40 bg-emerald-500/12 text-emerald-500"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-2)] hover:border-[var(--border-hi)]"
              } disabled:cursor-not-allowed`}
            >
              {isPlaying ? (
                <Pause size={10} aria-hidden="true" />
              ) : (
                <Play size={10} aria-hidden="true" />
              )}
              <span>{isPlaying ? "Live" : "Paused"}</span>
            </button>

            {/* Auto-Scroll Lock Toggle */}
            <button
              type="button"
              aria-pressed={autoScrollLock}
              disabled={disabled}
              onClick={() => {
                if (autoScrollLock) {
                  setAutoScrollLock(false);
                } else {
                  jumpToLiveTail();
                }
              }}
              title={
                autoScrollLock
                  ? "Auto-scroll locked to tail"
                  : "Auto-scroll unlocked"
              }
              className={`inline-flex h-6 items-center gap-1 rounded-lg border px-2 text-[10px] font-medium transition-colors ${
                autoScrollLock
                  ? "border-[var(--accent)]/45 bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--border-hi)] hover:text-[var(--fg-2)]"
              } disabled:cursor-not-allowed`}
            >
              {autoScrollLock ? (
                <Lock size={10} aria-hidden="true" />
              ) : (
                <Unlock size={10} aria-hidden="true" />
              )}
              <span className="hidden @[400px]:inline">Tail Lock</span>
            </button>
          </div>
        </div>

        {/* Filter & Live Regex Search Row */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-[var(--border)] bg-[var(--surface-2)]/35 px-2.5 py-1.5 @[480px]:px-3">
          {/* Severity Chips */}
          <div
            role="group"
            aria-label="Filter by log severity"
            className="flex flex-wrap items-center gap-1"
          >
            {SEVERITY_ORDER.map((sev) => {
              const active = enabledSeverities[sev];
              const hex = SEVERITY_STYLES[sev].hex;
              return (
                <button
                  key={sev}
                  type="button"
                  aria-pressed={active}
                  disabled={disabled}
                  onClick={() => toggleSeverity(sev)}
                  style={
                    active
                      ? {
                          color: `color-mix(in srgb, ${hex} 75%, var(--fg))`,
                          backgroundColor: `color-mix(in srgb, ${hex} 14%, transparent)`,
                          borderColor: `color-mix(in srgb, ${hex} 38%, transparent)`,
                        }
                      : undefined
                  }
                  className={`inline-flex h-5 items-center gap-1 rounded-md border px-1.5 font-mono text-[9.5px] font-semibold transition-colors ${
                    active
                      ? ""
                      : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted-2)] opacity-55 hover:opacity-85"
                  } disabled:cursor-not-allowed`}
                >
                  <span>{sev}</span>
                  <span className="hidden text-[8.5px] opacity-75 @[440px]:inline">
                    {severityCounts[sev]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Live Regex Input */}
          <div className="relative flex min-w-[126px] flex-1 items-center @[440px]:max-w-[240px]">
            <Regex
              size={11}
              aria-hidden="true"
              className={`pointer-events-none absolute left-2 ${
                regexState.error ? "text-rose-500" : "text-[var(--muted)]"
              }`}
            />
            <input
              type="text"
              value={query}
              disabled={disabled}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Regex filter (e.g. 503|timeout)"
              aria-label="Filter logs by regular expression"
              aria-invalid={regexState.error !== null}
              className={`h-6 w-full rounded-lg border bg-[var(--surface)] pl-6 pr-2 font-mono text-[10px] text-[var(--fg)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] disabled:cursor-not-allowed ${
                regexState.error
                  ? "border-rose-500/70"
                  : "border-[var(--border)]"
              }`}
            />
          </div>
        </div>

        {/* Regex Syntax Warning Banner */}
        {regexState.error && (
          <div
            role="alert"
            className="flex shrink-0 items-center gap-1.5 border-b border-rose-500/30 bg-rose-500/10 px-3 py-1 font-mono text-[10px] text-rose-500"
          >
            <AlertCircle size={11} className="shrink-0" aria-hidden="true" />
            <span className="truncate">Regex error: {regexState.error}</span>
          </div>
        )}

        {/* Windowed Virtualized Log Console */}
        <div className="relative min-h-[120px] flex-1 overflow-hidden bg-[var(--canvas)]/30">
          <div
            ref={viewportRef}
            role="log"
            aria-label="Structured streaming logs"
            aria-live="off"
            onScroll={handleViewportScroll}
            className="h-full w-full overflow-y-auto font-mono text-[10.5px]"
          >
            {filteredLogs.length === 0 ? (
              <div className="flex h-full min-h-[110px] flex-col items-center justify-center gap-1.5 p-4 text-center">
                <p className="text-[11.5px] font-medium text-[var(--fg-2)]">
                  No log lines match active filters
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    setEnabledSeverities({
                      DEBUG: true,
                      INFO: true,
                      WARN: true,
                      ERR: true,
                    });
                  }}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 font-sans text-[10.5px] font-medium text-[var(--fg)] hover:border-[var(--border-hi)]"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <div
                style={{ height: layout.totalHeight }}
                className="relative w-full"
              >
                {visibleSlice.map((idx) => {
                  const entry = filteredLogs[idx];
                  if (!entry) return null;
                  const isExpanded = expandedIds.has(entry.id);
                  const sevStyle = SEVERITY_STYLES[entry.severity];
                  const top = layout.offsets[idx];
                  const rowHeight = layout.heights[idx];

                  return (
                    <div
                      key={entry.id}
                      style={{
                        transform: `translateY(${top}px)`,
                        height: rowHeight,
                      }}
                      className={`absolute inset-x-0 top-0 border-b border-[var(--border)]/45 transition-colors ${
                        isExpanded
                          ? "bg-[var(--surface-2)]/80"
                          : "hover:bg-[var(--surface-2)]/45"
                      }`}
                    >
                      {/* Compact Single Log Line */}
                      <button
                        type="button"
                        disabled={disabled}
                        aria-expanded={isExpanded}
                        onClick={() => toggleRowExpanded(entry.id)}
                        style={{ height: ROW_BASE_HEIGHT }}
                        className="flex w-full items-center gap-1.5 px-2 text-left @[480px]:gap-2 @[480px]:px-2.5 disabled:cursor-not-allowed"
                      >
                        <span className="shrink-0 text-[var(--muted)]">
                          {isExpanded ? (
                            <ChevronDown size={11} aria-hidden="true" />
                          ) : (
                            <ChevronRight size={11} aria-hidden="true" />
                          )}
                        </span>

                        <span className="hidden shrink-0 text-[9.5px] tabular-nums text-[var(--muted)] @[440px]:inline">
                          {entry.timestamp}
                        </span>

                        <span
                          className="w-[34px] shrink-0 rounded px-1 py-0.25 text-center text-[9px] font-bold"
                          style={{
                            color: `color-mix(in srgb, ${sevStyle.hex} 78%, var(--fg))`,
                            backgroundColor: `color-mix(in srgb, ${sevStyle.hex} 15%, transparent)`,
                          }}
                        >
                          {sevStyle.short}
                        </span>

                        <span className="w-[68px] shrink-0 truncate text-[10px] font-semibold text-[var(--fg-2)] @[520px]:w-[80px]">
                          {highlightMatches(entry.service, regexState.source)}
                        </span>

                        <span className="min-w-0 flex-1 truncate text-[10.5px] text-[var(--fg)]">
                          {highlightMatches(entry.message, regexState.source)}
                        </span>

                        <span className="hidden shrink-0 text-[9.5px] tabular-nums text-[var(--muted)] @[560px]:inline">
                          {entry.latencyMs}ms
                        </span>
                      </button>

                      {/* Expandable Structured JSON Payload Inspector */}
                      {isExpanded && (
                        <div className="mx-2 mb-1.5 rounded-lg border border-[var(--border-hi)] bg-[var(--surface)] px-2.5 py-1.5 text-[10px] @[480px]:mx-3">
                          <div className="mb-1 flex items-center justify-between gap-2 border-b border-[var(--border)] pb-1">
                            <span className="truncate text-[9.5px] text-[var(--muted)]">
                              trace{" "}
                              <strong className="font-semibold text-[var(--fg-2)]">
                                {highlightMatches(entry.traceId, regexState.source)}
                              </strong>{" "}
                              · {entry.timestamp} · {entry.latencyMs}ms
                            </span>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCopyJson(entry);
                              }}
                              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-0.5 font-sans text-[9.5px] font-medium text-[var(--fg-2)] hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
                            >
                              {copiedId === entry.id ? (
                                <>
                                  <Check size={10} className="text-emerald-500" aria-hidden="true" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy size={10} aria-hidden="true" />
                                  <span>Copy JSON</span>
                                </>
                              )}
                            </button>
                          </div>

                          <div className="overflow-x-auto">
                            <JsonNodeView
                              value={entry.payload}
                              path={entry.id}
                              depth={0}
                              foldedPaths={foldedPaths}
                              onToggleFold={toggleFoldPath}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Floating Jump-To-Tail Pill when scrolled away from live bottom */}
          <AnimatePresence>
            {!autoScrollLock && filteredLogs.length > 0 && (
              <motion.button
                type="button"
                initial={reduced ? { opacity: 1 } : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
                transition={snappy}
                onClick={jumpToLiveTail}
                className="absolute bottom-2.5 right-3 inline-flex items-center gap-1.5 rounded-full border border-[var(--accent)]/50 bg-[var(--surface)]/95 px-2.5 py-1 text-[10px] font-semibold text-[var(--accent)] shadow-lg backdrop-blur-md transition hover:brightness-110"
              >
                <ArrowDown size={11} aria-hidden="true" />
                <span>
                  Jump to live tail{unseenCount > 0 ? ` (${unseenCount} new)` : ""}
                </span>
              </motion.button>
            )}
          </AnimatePresence>
        </div>
      </div>
    </ProShell>
  );
}

export default ProStructuredLogTailer;
