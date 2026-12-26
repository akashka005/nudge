"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  AlertTriangle,
  Pause,
  Play,
  Radio,
  X,
  Zap,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useInViewActive,
  useProMotion,
} from "./_shared/motion";

export type TelemetryRange = "1M" | "5M" | "15M";

export interface TelemetryAnomaly {
  id: string;
  label: string;
  severity: "warning" | "critical";
  summary: string;
}

export interface TelemetryPoint {
  id: number;
  timestampMs: number;
  latencyMs: number;
  throughputRps: number;
  anomaly?: TelemetryAnomaly;
}

export interface ProScrubbableTelemetryChartProps {
  title?: string;
  initialData?: TelemetryPoint[];
  range?: TelemetryRange;
  defaultRange?: TelemetryRange;
  onRangeChange?: (range: TelemetryRange) => void;
  streaming?: boolean;
  defaultStreaming?: boolean;
  onStreamingChange?: (playing: boolean) => void;
  onAnomalySelect?: (point: TelemetryPoint | null) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

const RANGES: { id: TelemetryRange; label: string; points: number }[] = [
  { id: "1M", label: "1M", points: 32 },
  { id: "5M", label: "5M", points: 56 },
  { id: "15M", label: "15M", points: 88 },
];

/** Fixed deterministic epoch so SSR and hydration always match identically. */
const BASE_EPOCH_MS = Date.UTC(2026, 5, 15, 14, 20, 0);
const STEP_MS = 2000;

const ANOMALY_CATALOG: TelemetryAnomaly[] = [
  {
    id: "gc-pause",
    label: "V8 Major GC Pause",
    severity: "critical",
    summary: "Heap compaction paused worker isolate in us-east-1b for 78ms.",
  },
  {
    id: "tls-reset",
    label: "Upstream Pool Reset",
    severity: "warning",
    summary: "Connection pool rotated 42 TLS sockets after upstream deploy.",
  },
  {
    id: "cold-start",
    label: "Autoscaler Burst",
    severity: "warning",
    summary: "14 fresh edge workers spun up during traffic inflection.",
  },
  {
    id: "cache-miss",
    label: "Redis Key Stampede",
    severity: "critical",
    summary: "Hot session key expired simultaneously across 6 regional PoPs.",
  },
];

function deterministicNoise(step: number): number {
  const x = Math.sin(step * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

function generatePoint(step: number): TelemetryPoint {
  const wave = Math.sin(step * 0.24) * 14 + Math.cos(step * 0.09) * 8;
  const jitter = (deterministicNoise(step) - 0.5) * 9;
  const throughputWave =
    Math.cos(step * 0.17) * 580 + Math.sin(step * 0.07) * 340;
  const throughputJitter = (deterministicNoise(step + 97) - 0.5) * 260;

  let latencyMs = Math.max(18, Math.round(46 + wave + jitter));
  let throughputRps = Math.max(
    920,
    Math.round(2850 + throughputWave + throughputJitter),
  );
  let anomaly: TelemetryAnomaly | undefined;

  // Inject deterministic, inspectable anomaly spikes at clean intervals
  if (step === 26 || step === 54 || step === 76 || (step > 90 && step % 24 === 10)) {
    const template = ANOMALY_CATALOG[Math.floor(step / 22) % ANOMALY_CATALOG.length];
    const spikeBoost = template.severity === "critical" ? 64 : 42;
    latencyMs = Math.min(158, latencyMs + spikeBoost);
    throughputRps = Math.max(780, throughputRps - 640);
    anomaly = {
      ...template,
      id: `${template.id}-${step}`,
    };
  }

  return {
    id: step,
    timestampMs: BASE_EPOCH_MS + step * STEP_MS,
    latencyMs,
    throughputRps,
    anomaly,
  };
}

function buildInitialStream(length = 92): TelemetryPoint[] {
  const pts: TelemetryPoint[] = [];
  for (let i = 0; i < length; i++) {
    pts.push(generatePoint(i));
  }
  return pts;
}

function formatUtcTime(ms: number): string {
  const d = new Date(ms);
  const hh = String(d.getUTCHours()).padStart(2, "0");
  const mm = String(d.getUTCMinutes()).padStart(2, "0");
  const ss = String(d.getUTCSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

/** Monotone cubic Catmull-Rom path avoiding overshoot spikes. */
function buildSmoothPath(coords: { x: number; y: number }[]): string {
  if (coords.length === 0) return "";
  if (coords.length === 1) return `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function ProScrubbableTelemetryChart({
  title = "Edge Telemetry Stream",
  initialData,
  range,
  defaultRange = "5M",
  onRangeChange,
  streaming,
  defaultStreaming = true,
  onStreamingChange,
  onAnomalySelect,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProScrubbableTelemetryChartProps) {
  const uid = useId();
  const { spring, snappy, reduced } = useProMotion();

  const shellRef = useRef<HTMLDivElement | null>(null);
  const chartBoxRef = useRef<HTMLDivElement | null>(null);
  const inView = useInViewActive(shellRef);

  const [activeRange, setActiveRange] = useControllable<TelemetryRange>(
    range,
    defaultRange,
    onRangeChange,
  );
  const [isStreaming, setIsStreaming] = useControllable<boolean>(
    streaming,
    defaultStreaming,
    onStreamingChange,
  );

  const [series, setSeries] = useState<TelemetryPoint[]>(
    () => initialData ?? buildInitialStream(92),
  );

  const [scrubIndex, setScrubIndex] = useState<number | null>(null);
  const [selectedAnomalyId, setSelectedAnomalyId] = useState<string | null>(
    null,
  );
  const [boxSize, setBoxSize] = useState<{ width: number; height: number }>({
    width: 480,
    height: 170,
  });

  // Track responsive pixel dimensions for crisp non-distorted SVG rendering
  useEffect(() => {
    const el = chartBoxRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect && rect.width > 40 && rect.height > 40) {
        setBoxSize({
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Live telemetry tick stream (automatically pauses offscreen, when disabled, or while scrubbing)
  const shouldTick =
    state === "ready" &&
    !disabled &&
    isStreaming &&
    inView &&
    scrubIndex === null &&
    selectedAnomalyId === null;

  useEffect(() => {
    if (!shouldTick) return;
    const timer = window.setInterval(() => {
      setSeries((prev) => {
        const lastId = prev.length > 0 ? prev[prev.length - 1].id : 0;
        const nextPt = generatePoint(lastId + 1);
        const trimmed = prev.length >= 120 ? prev.slice(prev.length - 119) : prev;
        return [...trimmed, nextPt];
      });
    }, 1150);
    return () => window.clearInterval(timer);
  }, [shouldTick]);

  const windowCount =
    RANGES.find((r) => r.id === activeRange)?.points ?? 56;

  const visibleData = useMemo(
    () => series.slice(Math.max(0, series.length - windowCount)),
    [series, windowCount],
  );

  const selectedAnomalyPoint = useMemo(() => {
    if (!selectedAnomalyId) return null;
    return (
      visibleData.find((p) => p.anomaly?.id === selectedAnomalyId) ?? null
    );
  }, [visibleData, selectedAnomalyId]);

  const activeIndex = useMemo(() => {
    if (visibleData.length === 0) return -1;
    if (scrubIndex !== null) {
      return Math.min(visibleData.length - 1, Math.max(0, scrubIndex));
    }
    if (selectedAnomalyPoint) {
      return visibleData.findIndex((p) => p.id === selectedAnomalyPoint.id);
    }
    return visibleData.length - 1;
  }, [visibleData, scrubIndex, selectedAnomalyPoint]);

  const activePoint = activeIndex >= 0 ? visibleData[activeIndex] : null;
  const isScrubbing = scrubIndex !== null || selectedAnomalyPoint !== null;

  // Chart layout geometry
  const padLeft = 34;
  const padRight = 34;
  const padTop = 14;
  const padBottom = 22;
  const plotW = Math.max(80, boxSize.width - padLeft - padRight);
  const plotH = Math.max(60, boxSize.height - padTop - padBottom);

  const geometry = useMemo(() => {
    if (visibleData.length === 0) {
      return {
        latPath: "",
        latArea: "",
        tpsPath: "",
        tpsArea: "",
        latCoords: [] as { x: number; y: number }[],
        tpsCoords: [] as { x: number; y: number }[],
        maxLat: 160,
        maxTps: 4200,
        avgLat: 0,
        anomalies: [] as { point: TelemetryPoint; idx: number; x: number; y: number }[],
      };
    }

    let maxLatRaw = 100;
    let maxTpsRaw = 3600;
    let latSum = 0;

    for (const pt of visibleData) {
      if (pt.latencyMs > maxLatRaw) maxLatRaw = pt.latencyMs;
      if (pt.throughputRps > maxTpsRaw) maxTpsRaw = pt.throughputRps;
      latSum += pt.latencyMs;
    }

    const maxLat = Math.ceil(maxLatRaw / 20) * 20;
    const maxTps = Math.ceil(maxTpsRaw / 500) * 500;
    const n = visibleData.length;

    const latCoords = visibleData.map((pt, i) => ({
      x: padLeft + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW),
      y: padTop + plotH - (pt.latencyMs / maxLat) * plotH,
    }));

    const tpsCoords = visibleData.map((pt, i) => ({
      x: padLeft + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW),
      y: padTop + plotH - (pt.throughputRps / maxTps) * plotH,
    }));

    const latPath = buildSmoothPath(latCoords);
    const tpsPath = buildSmoothPath(tpsCoords);
    const baseY = (padTop + plotH).toFixed(1);
    const firstX = latCoords[0].x.toFixed(1);
    const lastX = latCoords[latCoords.length - 1].x.toFixed(1);

    const latArea = `${latPath} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
    const tpsArea = `${tpsPath} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;

    const anomalies: { point: TelemetryPoint; idx: number; x: number; y: number }[] =
      [];
    visibleData.forEach((pt, idx) => {
      if (pt.anomaly) {
        anomalies.push({
          point: pt,
          idx,
          x: latCoords[idx].x,
          y: latCoords[idx].y,
        });
      }
    });

    return {
      latPath,
      latArea,
      tpsPath,
      tpsArea,
      latCoords,
      tpsCoords,
      maxLat,
      maxTps,
      avgLat: Math.round(latSum / n),
      anomalies,
    };
  }, [visibleData, plotW, plotH]);

  const indexFromClientX = useCallback(
    (clientX: number) => {
      const el = chartBoxRef.current;
      if (!el || visibleData.length <= 1) return 0;
      const rect = el.getBoundingClientRect();
      const relX = clientX - rect.left - padLeft;
      const ratio = Math.min(1, Math.max(0, relX / plotW));
      return Math.round(ratio * (visibleData.length - 1));
    },
    [visibleData.length, plotW],
  );

  const handlePointerScrub = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (disabled || visibleData.length === 0) return;
      setScrubIndex(indexFromClientX(e.clientX));
    },
    [disabled, visibleData.length, indexFromClientX],
  );

  const handleInspectAnomaly = useCallback(
    (pt: TelemetryPoint) => {
      if (disabled || !pt.anomaly) return;
      const nextId = selectedAnomalyId === pt.anomaly.id ? null : pt.anomaly.id;
      setSelectedAnomalyId(nextId);
      setScrubIndex(null);
      onAnomalySelect?.(nextId ? pt : null);
    },
    [disabled, selectedAnomalyId, onAnomalySelect],
  );

  const handleChartKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (disabled || visibleData.length === 0) return;
      const step = e.shiftKey ? 5 : 1;
      const current = scrubIndex ?? activeIndex;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setSelectedAnomalyId(null);
        setScrubIndex(Math.max(0, current - step));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setSelectedAnomalyId(null);
        setScrubIndex(Math.min(visibleData.length - 1, current + step));
      } else if (e.key === "Home") {
        e.preventDefault();
        setSelectedAnomalyId(null);
        setScrubIndex(0);
      } else if (e.key === "End") {
        e.preventDefault();
        setSelectedAnomalyId(null);
        setScrubIndex(visibleData.length - 1);
      } else if (e.key === " ") {
        e.preventDefault();
        setIsStreaming((prev) => !prev);
      } else if (e.key === "Escape") {
        e.preventDefault();
        setScrubIndex(null);
        setSelectedAnomalyId(null);
        onAnomalySelect?.(null);
      }
    },
    [
      disabled,
      visibleData.length,
      scrubIndex,
      activeIndex,
      setIsStreaming,
      onAnomalySelect,
    ],
  );

  if (state !== "ready" || visibleData.length === 0) {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state === "ready" ? "empty" : state}
          title={
            state === "loading"
              ? "Connecting live telemetry stream…"
              : state === "error"
                ? "Telemetry collector unreachable"
                : "No telemetry points available"
          }
          detail={
            state === "error"
              ? "WebSocket ingest dropped before completing handshake."
              : state === "empty"
                ? "Resume streaming or provide telemetry samples to inspect metrics."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const activeLatCoord =
    activeIndex >= 0 ? geometry.latCoords[activeIndex] : undefined;
  const activeTpsCoord =
    activeIndex >= 0 ? geometry.tpsCoords[activeIndex] : undefined;

  const latDelta = activePoint ? activePoint.latencyMs - geometry.avgLat : 0;
  const tpsColor = "color-mix(in srgb, #0ea5e9 78%, var(--fg))";

  return (
    <ProShell
      className={`@container flex h-full max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      <div ref={shellRef} className="flex min-h-0 flex-1 flex-col">
        {/* Top Controls */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--accent-soft)] text-[var(--accent)]">
              <Activity size={13} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
                  {title}
                </h3>
                <span
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[9px] font-medium text-[var(--muted)]"
                  title={
                    !inView
                      ? "Paused while offscreen"
                      : shouldTick
                        ? "Live stream active"
                        : "Stream paused"
                  }
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      shouldTick
                        ? "animate-pulse bg-emerald-500"
                        : "bg-[var(--muted-2)]"
                    }`}
                  />
                  <span>
                    {shouldTick
                      ? "LIVE"
                      : !inView
                        ? "OFFSCREEN"
                        : isScrubbing
                          ? "HOLD"
                          : "PAUSED"}
                  </span>
                </span>
              </div>
              <p className="truncate font-mono text-[10px] text-[var(--muted)]">
                {geometry.anomalies.length} anomal
                {geometry.anomalies.length === 1 ? "y" : "ies"} in {activeRange}{" "}
                window
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Play / Pause Stream */}
            <motion.button
              type="button"
              whileTap={reduced ? undefined : { scale: 0.94 }}
              transition={snappy}
              disabled={disabled}
              aria-pressed={isStreaming}
              aria-label={isStreaming ? "Pause live stream" : "Resume live stream"}
              onClick={() => setIsStreaming((prev) => !prev)}
              className={`inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[10px] font-semibold transition-colors ${
                isStreaming
                  ? "border-[var(--border-hi)] bg-[var(--surface)] text-[var(--fg)]"
                  : "border-[var(--accent)]/45 bg-[var(--accent-soft)] text-[var(--accent)]"
              } disabled:cursor-not-allowed`}
            >
              {isStreaming ? (
                <Pause size={10} aria-hidden="true" />
              ) : (
                <Play size={10} aria-hidden="true" />
              )}
              <span className="hidden @[400px]:inline">
                {isStreaming ? "Pause" : "Stream"}
              </span>
            </motion.button>

            {/* Range Window Switcher */}
            <div
              role="radiogroup"
              aria-label="Telemetry time window"
              className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5"
            >
              {RANGES.map((opt) => {
                const isSelected = activeRange === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    disabled={disabled}
                    onClick={() => {
                      setActiveRange(opt.id);
                      setScrubIndex(null);
                    }}
                    className={`relative rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                      isSelected
                        ? "text-[var(--fg)]"
                        : "text-[var(--muted)] hover:text-[var(--fg-2)]"
                    } disabled:cursor-not-allowed`}
                  >
                    {isSelected && (
                      <motion.span
                        layoutId={`${uid}-range-pill`}
                        transition={spring}
                        className="absolute inset-0 rounded-full border border-[var(--border-hi)] bg-[var(--surface-3)]"
                      />
                    )}
                    <span className="relative z-10">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Live / Scrubbed Dual-Series HUD Strip */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-1.5">
          <div className="flex flex-wrap items-center gap-3">
            {/* Series 1: p95 Latency */}
            <div className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
              <span className="text-[10px] text-[var(--muted)]">p95</span>
              <span className="font-mono text-[12.5px] font-bold tabular-nums text-[var(--fg)]">
                {activePoint?.latencyMs ?? 0}ms
              </span>
              <span
                className="hidden font-mono text-[9.5px] tabular-nums @[420px]:inline"
                style={{
                  color:
                    latDelta > 18
                      ? "color-mix(in srgb, #e11d48 72%, var(--fg))"
                      : "var(--muted)",
                }}
              >
                ({latDelta >= 0 ? "+" : ""}
                {latDelta}ms)
              </span>
            </div>

            {/* Series 2: Throughput */}
            <div className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: "#0ea5e9" }}
              />
              <span className="text-[10px] text-[var(--muted)]">RPS</span>
              <span
                className="font-mono text-[12.5px] font-bold tabular-nums"
                style={{ color: tpsColor }}
              >
                {(activePoint?.throughputRps ?? 0).toLocaleString("en-US")}
              </span>
              <span className="hidden text-[9.5px] text-[var(--muted)] @[460px]:inline">
                req/s
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 font-mono text-[10px] tabular-nums text-[var(--muted)]">
            <Radio size={10} className="text-[var(--accent)]" aria-hidden="true" />
            <span>
              {activePoint ? `${formatUtcTime(activePoint.timestampMs)} UTC` : "—"}
            </span>
          </div>
        </div>

        {/* Interactive Scrubbable SVG Canvas */}
        <div
          ref={chartBoxRef}
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label="Scrubbable telemetry chart. Use left and right arrow keys to inspect samples."
          aria-valuemin={0}
          aria-valuemax={Math.max(0, visibleData.length - 1)}
          aria-valuenow={Math.max(0, activeIndex)}
          aria-valuetext={
            activePoint
              ? `${formatUtcTime(activePoint.timestampMs)} UTC: p95 latency ${activePoint.latencyMs} milliseconds, throughput ${activePoint.throughputRps} requests per second${
                  activePoint.anomaly ? `, anomaly ${activePoint.anomaly.label}` : ""
                }`
              : undefined
          }
          onPointerMove={handlePointerScrub}
          onPointerDown={handlePointerScrub}
          onPointerLeave={() => setScrubIndex(null)}
          onKeyDown={handleChartKeyDown}
          className="relative min-h-[148px] flex-1 cursor-crosshair touch-none select-none overflow-hidden bg-[var(--surface)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--accent)]"
        >
          <svg
            width={boxSize.width}
            height={boxSize.height}
            className="block h-full w-full overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`${uid}-lat-fill`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.28" />
                <stop offset="100%" stopColor="var(--accent)" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id={`${uid}-tps-fill`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Horizontal Gridlines + Dual Y-Axis Labels */}
            {[0, 0.33, 0.66, 1].map((t) => {
              const y = padTop + plotH * (1 - t);
              const latLabel = Math.round(geometry.maxLat * t);
              const tpsLabel = `${((geometry.maxTps * t) / 1000).toFixed(1)}k`;
              return (
                <g key={t}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={padLeft + plotW}
                    y2={y}
                    stroke="var(--border)"
                    strokeDasharray={t === 0 ? undefined : "2 3"}
                    strokeWidth={1}
                  />
                  <text
                    x={padLeft - 5}
                    y={y + 3}
                    textAnchor="end"
                    fill="var(--muted-2)"
                    fontSize={9}
                    fontFamily="var(--font-mono)"
                  >
                    {latLabel}
                  </text>
                  <text
                    x={padLeft + plotW + 5}
                    y={y + 3}
                    textAnchor="start"
                    fill="var(--muted-2)"
                    fontSize={9}
                    fontFamily="var(--font-mono)"
                  >
                    {tpsLabel}
                  </text>
                </g>
              );
            })}

            {/* Area Fills */}
            <path d={geometry.tpsArea} fill={`url(#${uid}-tps-fill)`} />
            <path d={geometry.latArea} fill={`url(#${uid}-lat-fill)`} />

            {/* Series Lines */}
            <path
              d={geometry.tpsPath}
              fill="none"
              stroke="#0ea5e9"
              strokeWidth={1.6}
              strokeOpacity={0.85}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <path
              d={geometry.latPath}
              fill="none"
              stroke="var(--accent)"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
            />

            {/* Crosshair & Active Sample Dots */}
            {activeLatCoord && activeTpsCoord && (
              <g>
                <line
                  x1={activeLatCoord.x}
                  y1={padTop}
                  x2={activeLatCoord.x}
                  y2={padTop + plotH}
                  stroke={isScrubbing ? "var(--fg)" : "var(--border-hi)"}
                  strokeWidth={1}
                  strokeDasharray="3 3"
                  strokeOpacity={isScrubbing ? 0.55 : 0.4}
                />
                <circle
                  cx={activeTpsCoord.x}
                  cy={activeTpsCoord.y}
                  r={3.8}
                  fill="#0ea5e9"
                  stroke="var(--surface)"
                  strokeWidth={1.5}
                />
                <circle
                  cx={activeLatCoord.x}
                  cy={activeLatCoord.y}
                  r={4.5}
                  fill="var(--accent)"
                  stroke="var(--surface)"
                  strokeWidth={1.75}
                />
              </g>
            )}

            {/* X-Axis Timestamps */}
            {[0, 0.5, 1].map((t) => {
              const idx = Math.round(t * (visibleData.length - 1));
              const pt = visibleData[idx];
              if (!pt) return null;
              const x = padLeft + t * plotW;
              return (
                <text
                  key={t}
                  x={x}
                  y={boxSize.height - 6}
                  textAnchor={t === 0 ? "start" : t === 1 ? "end" : "middle"}
                  fill="var(--muted-2)"
                  fontSize={9}
                  fontFamily="var(--font-mono)"
                >
                  {formatUtcTime(pt.timestampMs)}
                </text>
              );
            })}
          </svg>

          {/* Accessible Clickable Anomaly Marker Dots Overlay */}
          {geometry.anomalies.map(({ point, x, y }) => {
            const anomaly = point.anomaly!;
            const isSelected = selectedAnomalyId === anomaly.id;
            const isCrit = anomaly.severity === "critical";
            return (
              <button
                key={anomaly.id}
                type="button"
                disabled={disabled}
                aria-pressed={isSelected}
                aria-label={`Inspect anomaly: ${anomaly.label} at ${formatUtcTime(point.timestampMs)} UTC, ${point.latencyMs}ms`}
                title={`${anomaly.label} (${point.latencyMs}ms) — click to inspect`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  handleInspectAnomaly(point);
                }}
                style={{
                  left: `${x}px`,
                  top: `${y}px`,
                }}
                className={`group absolute flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-not-allowed`}
              >
                <span
                  className={`absolute h-4 w-4 rounded-full ${
                    isCrit ? "bg-rose-500/25" : "bg-amber-500/25"
                  } ${!reduced ? "animate-ping" : ""}`}
                />
                <span
                  className={`relative h-2.5 w-2.5 rounded-full border-2 border-[var(--surface)] shadow-xs transition-transform group-hover:scale-125 ${
                    isSelected
                      ? "scale-125 bg-[var(--fg)] ring-2 ring-[var(--accent)]"
                      : isCrit
                        ? "bg-rose-500"
                        : "bg-amber-500"
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Anomaly Inspector Strip / Quick Anomaly Pills */}
        <AnimatePresence mode="wait" initial={false}>
          {selectedAnomalyPoint?.anomaly ? (
            <motion.div
              key={selectedAnomalyPoint.anomaly.id}
              role="region"
              aria-label="Anomaly inspection details"
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: 4 }}
              transition={snappy}
              className="flex shrink-0 items-start justify-between gap-2 border-t border-[var(--border)] px-3 py-2 text-[10.5px]"
              style={{
                backgroundColor:
                  selectedAnomalyPoint.anomaly.severity === "critical"
                    ? "color-mix(in srgb, #e11d48 11%, var(--surface))"
                    : "color-mix(in srgb, #d97706 11%, var(--surface))",
              }}
            >
              <div className="flex min-w-0 items-start gap-2">
                <AlertTriangle
                  size={13}
                  className="mt-0.5 shrink-0"
                  style={{
                    color:
                      selectedAnomalyPoint.anomaly.severity === "critical"
                        ? "color-mix(in srgb, #e11d48 75%, var(--fg))"
                        : "color-mix(in srgb, #d97706 75%, var(--fg))",
                  }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[var(--fg)]">
                      {selectedAnomalyPoint.anomaly.label}
                    </span>
                    <span className="font-mono text-[9.5px] text-[var(--muted)]">
                      {formatUtcTime(selectedAnomalyPoint.timestampMs)} UTC ·{" "}
                      {selectedAnomalyPoint.latencyMs}ms ·{" "}
                      {selectedAnomalyPoint.throughputRps.toLocaleString("en-US")}{" "}
                      rps
                    </span>
                  </div>
                  <p className="mt-0.5 leading-snug text-[var(--fg-2)]">
                    {selectedAnomalyPoint.anomaly.summary}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close anomaly inspector"
                onClick={() => {
                  setSelectedAnomalyId(null);
                  onAnomalySelect?.(null);
                }}
                className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--fg)]"
              >
                <X size={11} />
              </button>
            </motion.div>
          ) : (
            <motion.div
              key="anomaly-bar"
              initial={{ opacity: 0.9 }}
              animate={{ opacity: 1 }}
              transition={snappy}
              className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-t border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-1.5 text-[10px]"
            >
              <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 font-medium text-[var(--muted)]">
                  <Zap size={10} className="text-[var(--accent)]" aria-hidden="true" />
                  Anomalies:
                </span>
                {geometry.anomalies.length === 0 ? (
                  <span className="font-mono text-[var(--muted-2)]">
                    Nominal · 0 spikes
                  </span>
                ) : (
                  geometry.anomalies.slice(-3).map(({ point }) => (
                    <button
                      key={point.anomaly!.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleInspectAnomaly(point)}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[9.5px] text-[var(--fg-2)] transition hover:border-[var(--accent)]/50 hover:text-[var(--fg)] disabled:cursor-not-allowed"
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          point.anomaly!.severity === "critical"
                            ? "bg-rose-500"
                            : "bg-amber-500"
                        }`}
                      />
                      <span className="max-w-[110px] truncate">
                        {point.anomaly!.label}
                      </span>
                    </button>
                  ))
                )}
              </div>
              <span className="hidden font-mono text-[9.5px] text-[var(--muted-2)] @[520px]:inline">
                Scrub pointer or ← → keys
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ProShell>
  );
}

export default ProScrubbableTelemetryChart;
