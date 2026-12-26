"use client";

import {
  useCallback,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { motion } from "motion/react";
import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Clock,
  DollarSign,
  Layers,
  ShieldCheck,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type KpiPeriod = "7D" | "30D" | "90D";

export type KpiFormat = "currency" | "integer" | "ms" | "percent";

export interface KpiSeriesPoint {
  dateLabel: string;
  value: number;
}

export interface KpiPeriodSeries {
  points: KpiSeriesPoint[];
  targetValue: number;
  targetLabel: string;
}

export interface KpiMetricItem {
  id: string;
  label: string;
  shortLabel: string;
  format: KpiFormat;
  /** True when lower values represent better performance (e.g., P99 Latency). */
  lowerIsBetter?: boolean;
  series: Record<KpiPeriod, KpiPeriodSeries>;
}

export interface ProKpiMetricDeckProps {
  title?: string;
  metrics?: KpiMetricItem[];
  period?: KpiPeriod;
  defaultPeriod?: KpiPeriod;
  onPeriodChange?: (period: KpiPeriod) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

const PERIODS: KpiPeriod[] = ["7D", "30D", "90D"];

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** Fixed UTC anchor date for deterministic SSR-safe date labels. */
const ANCHOR_DATE_MS = Date.UTC(2026, 5, 15);
const DAY_MS = 86_400_000;

function formatDateOffset(daysBack: number): string {
  const d = new Date(ANCHOR_DATE_MS - daysBack * DAY_MS);
  return `${MONTH_NAMES[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

function generateMetricPoints(
  count: number,
  spanDays: number,
  startVal: number,
  endVal: number,
  amplitude: number,
  phase: number,
  decimals: number,
): KpiSeriesPoint[] {
  const pts: KpiSeriesPoint[] = [];
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 1 : i / (count - 1);
    const daysBack = Math.round((1 - t) * spanDays);
    const curve = startVal + (endVal - startVal) * Math.pow(t, 0.92);
    const ripple =
      Math.sin(i * 1.15 + phase) * amplitude * 0.65 +
      Math.cos(i * 0.55 + phase * 1.7) * amplitude * 0.35;
    // Taper ripple on final point so headline stays exact
    const dampedRipple = i === count - 1 ? 0 : ripple;
    const raw = curve + dampedRipple;
    const factor = 10 ** decimals;
    pts.push({
      dateLabel: daysBack === 0 ? "Jun 15" : formatDateOffset(daysBack),
      value: Math.round(raw * factor) / factor,
    });
  }
  return pts;
}

const DEFAULT_METRICS: KpiMetricItem[] = [
  {
    id: "net-mrr",
    label: "Net MRR",
    shortLabel: "MRR",
    format: "currency",
    lowerIsBetter: false,
    series: {
      "7D": {
        points: generateMetricPoints(14, 6, 179400, 184200, 1400, 0.4, 0),
        targetValue: 200000,
        targetLabel: "$200k goal",
      },
      "30D": {
        points: generateMetricPoints(18, 29, 160800, 184200, 2900, 0.9, 0),
        targetValue: 200000,
        targetLabel: "$200k goal",
      },
      "90D": {
        points: generateMetricPoints(22, 89, 128500, 184200, 4800, 1.3, 0),
        targetValue: 200000,
        targetLabel: "$200k goal",
      },
    },
  },
  {
    id: "active-workspaces",
    label: "Active Workspaces",
    shortLabel: "Workspaces",
    format: "integer",
    lowerIsBetter: false,
    series: {
      "7D": {
        points: generateMetricPoints(14, 6, 3310, 3418, 34, 1.8, 0),
        targetValue: 3800,
        targetLabel: "3.8k goal",
      },
      "30D": {
        points: generateMetricPoints(18, 29, 2980, 3418, 65, 2.2, 0),
        targetValue: 3800,
        targetLabel: "3.8k goal",
      },
      "90D": {
        points: generateMetricPoints(22, 89, 2340, 3418, 110, 0.7, 0),
        targetValue: 3800,
        targetLabel: "3.8k goal",
      },
    },
  },
  {
    id: "p99-latency",
    label: "P99 Latency",
    shortLabel: "P99",
    format: "ms",
    lowerIsBetter: true,
    series: {
      "7D": {
        points: generateMetricPoints(14, 6, 158, 142, 7.5, 2.7, 0),
        targetValue: 150,
        targetLabel: "< 150ms SLO",
      },
      "30D": {
        points: generateMetricPoints(18, 29, 174, 142, 11, 1.1, 0),
        targetValue: 150,
        targetLabel: "< 150ms SLO",
      },
      "90D": {
        points: generateMetricPoints(22, 89, 218, 142, 15, 0.2, 0),
        targetValue: 150,
        targetLabel: "< 150ms SLO",
      },
    },
  },
  {
    id: "error-budget",
    label: "Error Budget",
    shortLabel: "SLO",
    format: "percent",
    lowerIsBetter: false,
    series: {
      "7D": {
        points: generateMetricPoints(14, 6, 99.91, 99.95, 0.018, 3.4, 2),
        targetValue: 99.9,
        targetLabel: "99.90% floor",
      },
      "30D": {
        points: generateMetricPoints(18, 29, 99.88, 99.95, 0.028, 2.1, 2),
        targetValue: 99.9,
        targetLabel: "99.90% floor",
      },
      "90D": {
        points: generateMetricPoints(22, 89, 99.84, 99.95, 0.036, 0.8, 2),
        targetValue: 99.9,
        targetLabel: "99.90% floor",
      },
    },
  },
];

function formatKpiValue(value: number, format: KpiFormat): string {
  switch (format) {
    case "currency":
      if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
      if (value >= 10_000) return `$${(value / 1_000).toFixed(1)}k`;
      return `$${Math.round(value).toLocaleString("en-US")}`;
    case "integer":
      return Math.round(value).toLocaleString("en-US");
    case "ms":
      return `${Math.round(value)}ms`;
    case "percent":
      return `${value.toFixed(2)}%`;
  }
}

function computePacingPct(metric: KpiMetricItem, currentVal: number, target: number): number {
  if (target <= 0) return 0;
  if (metric.lowerIsBetter) {
    // Under SLO threshold -> 100% healthy pacing; above -> proportionally reduced
    if (currentVal <= target) return Math.min(100, Math.round((target / Math.max(1, currentVal)) * 88));
    return Math.max(18, Math.round((target / currentVal) * 85));
  }
  if (metric.format === "percent") {
    // Error budget health scaled against 99.50%..100% reliability window
    const floor = 99.5;
    const norm = ((currentVal - floor) / (100 - floor)) * 100;
    return Math.min(100, Math.max(8, Math.round(norm)));
  }
  return Math.min(100, Math.max(4, Math.round((currentVal / target) * 100)));
}

function buildSparklineGeometry(
  points: KpiSeriesPoint[],
  width: number,
  height: number,
) {
  if (points.length === 0) {
    return { linePath: "", areaPath: "", coords: [] as { x: number; y: number }[] };
  }
  let min = points[0].value;
  let max = points[0].value;
  for (const p of points) {
    if (p.value < min) min = p.value;
    if (p.value > max) max = p.value;
  }
  const padX = 4;
  const padY = 5;
  const span = Math.max(max - min, Math.abs(max) * 0.0005, 0.01);
  const w = width - padX * 2;
  const h = height - padY * 2;

  const coords = points.map((p, idx) => ({
    x: padX + (points.length === 1 ? w / 2 : (idx / (points.length - 1)) * w),
    y: padY + h - ((p.value - min) / span) * h,
  }));

  let linePath = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    linePath += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }

  const baseY = (height - 1).toFixed(1);
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${baseY} L ${coords[0].x.toFixed(1)} ${baseY} Z`;

  return { linePath, areaPath, coords };
}

function MetricIcon({ id }: { id: string }) {
  const props = {
    size: 11,
    className: "shrink-0 text-[var(--fg-2)]",
    "aria-hidden": true as const,
  };
  switch (id) {
    case "net-mrr":
      return <DollarSign {...props} />;
    case "active-workspaces":
      return <Layers {...props} />;
    case "p99-latency":
      return <Clock {...props} />;
    case "error-budget":
      return <ShieldCheck {...props} />;
    default:
      return <BarChart3 {...props} />;
  }
}

interface KpiCardProps {
  metric: KpiMetricItem;
  period: KpiPeriod;
  uid: string;
  disabled: boolean;
}

function KpiMetricCard({ metric, period, uid, disabled }: KpiCardProps) {
  const { spring } = useProMotion();
  const sparkRef = useRef<HTMLDivElement | null>(null);
  const [scrubIdx, setScrubIdx] = useState<number | null>(null);

  const periodData = metric.series[period];
  const points = periodData.points;
  const lastIdx = Math.max(0, points.length - 1);
  const activeIdx =
    scrubIdx !== null ? Math.min(lastIdx, Math.max(0, scrubIdx)) : lastIdx;
  const activePt = points[activeIdx] ?? { dateLabel: "—", value: 0 };
  const startPt = points[0] ?? activePt;

  const rawDeltaPct =
    startPt.value !== 0
      ? ((activePt.value - startPt.value) / Math.abs(startPt.value)) * 100
      : 0;
  const isFavorable = metric.lowerIsBetter
    ? rawDeltaPct <= 0
    : rawDeltaPct >= 0;

  const pacingPct = computePacingPct(
    metric,
    activePt.value,
    periodData.targetValue,
  );

  const svgW = 180;
  const svgH = 44;
  const spark = useMemo(
    () => buildSparklineGeometry(points, svgW, svgH),
    [points],
  );
  const activeCoord = spark.coords[activeIdx];

  const updateFromClientX = useCallback(
    (clientX: number) => {
      const el = sparkRef.current;
      if (!el || points.length <= 1) return;
      const rect = el.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      setScrubIdx(Math.round(ratio * (points.length - 1)));
    },
    [points.length],
  );

  const handlePointer = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (disabled) return;
      updateFromClientX(e.clientX);
    },
    [disabled, updateFromClientX],
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (disabled || points.length === 0) return;
      const current = scrubIdx ?? lastIdx;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setScrubIdx(Math.max(0, current - 1));
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setScrubIdx(Math.min(lastIdx, current + 1));
      } else if (e.key === "Home") {
        e.preventDefault();
        setScrubIdx(0);
      } else if (e.key === "End" || e.key === "Escape") {
        e.preventDefault();
        setScrubIdx(null);
      }
    },
    [disabled, points.length, scrubIdx, lastIdx],
  );

  const isScrubbing = scrubIdx !== null;
  const strokeColor = isFavorable ? "var(--accent)" : "#e11d48";
  const badgeColor = isFavorable
    ? "color-mix(in srgb, #10b981 68%, var(--fg))"
    : "color-mix(in srgb, #e11d48 72%, var(--fg))";
  const badgeBg = isFavorable
    ? "color-mix(in srgb, #10b981 12%, transparent)"
    : "color-mix(in srgb, #e11d48 12%, transparent)";
  const badgeBorder = isFavorable
    ? "color-mix(in srgb, #10b981 30%, transparent)"
    : "color-mix(in srgb, #e11d48 32%, transparent)";

  const deltaDisplay =
    metric.format === "percent"
      ? `${rawDeltaPct >= 0 ? "+" : ""}${(activePt.value - startPt.value).toFixed(2)}pp`
      : `${rawDeltaPct >= 0 ? "+" : ""}${rawDeltaPct.toFixed(1)}%`;

  return (
    <article
      aria-label={`${metric.label}: ${formatKpiValue(activePt.value, metric.format)} on ${activePt.dateLabel}`}
      className={`group flex flex-col justify-between rounded-xl border p-2.5 transition-colors ${
        isScrubbing
          ? "border-[var(--accent)]/55 bg-[var(--surface-2)]/85"
          : "border-[var(--border)] bg-[var(--surface-2)]/45 hover:border-[var(--border-hi)]"
      }`}
    >
      {/* Card Top Row: Label + Date */}
      <div className="flex items-center justify-between gap-1.5">
        <span className="inline-flex min-w-0 items-center gap-1 text-[10.5px] font-medium text-[var(--muted)]">
          <MetricIcon id={metric.id} />
          <span className="truncate">{metric.label}</span>
        </span>
        <span
          className={`shrink-0 font-mono text-[9.5px] tabular-nums transition-colors ${
            isScrubbing
              ? "font-semibold text-[var(--accent)]"
              : "text-[var(--muted-2)]"
          }`}
        >
          {isScrubbing ? activePt.dateLabel : `${period} · ${activePt.dateLabel}`}
        </span>
      </div>

      {/* Live Value + Variance Delta Badge */}
      <div className="mt-1 flex flex-wrap items-baseline justify-between gap-1">
        <span className="font-mono text-[18px] leading-tight font-bold tracking-tight tabular-nums text-[var(--fg)]">
          {formatKpiValue(activePt.value, metric.format)}
        </span>
        <span
          className="inline-flex items-center gap-0.5 rounded-full border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold tabular-nums"
          style={{
            color: badgeColor,
            backgroundColor: badgeBg,
            borderColor: badgeBorder,
          }}
        >
          {rawDeltaPct >= 0 ? (
            <ArrowUpRight size={9.5} aria-hidden="true" />
          ) : (
            <ArrowDownRight size={9.5} aria-hidden="true" />
          )}
          <span>{deltaDisplay}</span>
        </span>
      </div>

      {/* Scrubbable Sparkline */}
      <div
        ref={sparkRef}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={`${metric.label} ${period} sparkline. Scrub with pointer or arrow keys.`}
        aria-valuemin={0}
        aria-valuemax={lastIdx}
        aria-valuenow={activeIdx}
        aria-valuetext={`${activePt.dateLabel}: ${formatKpiValue(activePt.value, metric.format)}`}
        onPointerMove={handlePointer}
        onPointerDown={handlePointer}
        onPointerLeave={() => setScrubIdx(null)}
        onKeyDown={handleKeyDown}
        className="relative mt-2 h-11 w-full cursor-crosshair touch-none select-none rounded-lg bg-[var(--surface)]/75 px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
      >
        <svg
          viewBox={`0 0 ${svgW} ${svgH}`}
          preserveAspectRatio="none"
          className="h-full w-full overflow-visible"
          aria-hidden="true"
        >
          <defs>
            <linearGradient
              id={`${uid}-${metric.id}-grad`}
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
              <stop offset="100%" stopColor={strokeColor} stopOpacity="0.0" />
            </linearGradient>
          </defs>

          <line
            x1={0}
            y1={svgH / 2}
            x2={svgW}
            y2={svgH / 2}
            stroke="var(--border)"
            strokeDasharray="2 3"
            strokeWidth={0.8}
          />

          <path d={spark.areaPath} fill={`url(#${uid}-${metric.id}-grad)`} />
          <path
            d={spark.linePath}
            fill="none"
            stroke={strokeColor}
            strokeWidth={1.8}
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {activeCoord && (
            <line
              x1={activeCoord.x}
              y1={2}
              x2={activeCoord.x}
              y2={svgH - 1}
              stroke="var(--fg)"
              strokeOpacity={isScrubbing ? 0.5 : 0.18}
              strokeWidth={1}
              strokeDasharray="2 2"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>

        {/* Crisp Circular HTML Indicator Dot (never stretches under SVG aspect ratio) */}
        {activeCoord && (
          <span
            aria-hidden="true"
            style={{
              left: `calc(${(activeCoord.x / svgW) * 100}%)`,
              top: `calc(${(activeCoord.y / svgH) * 100}%)`,
              backgroundColor: strokeColor,
            }}
            className={`pointer-events-none absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--surface)] shadow-xs transition-transform ${
              isScrubbing ? "scale-125" : "scale-100"
            }`}
          />
        )}
      </div>

      {/* Target Pacing Progress Bar */}
      <div className="mt-2">
        <div className="mb-1 flex items-center justify-between gap-1 text-[9.5px]">
          <span className="truncate text-[var(--muted)]">
            {periodData.targetLabel}
          </span>
          <span className="shrink-0 font-mono font-semibold tabular-nums text-[var(--fg-2)]">
            {pacingPct}%
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
          <motion.div
            animate={{ width: `${pacingPct}%` }}
            transition={spring}
            className="h-full rounded-full"
            style={{
              backgroundColor: isFavorable ? "var(--accent)" : "#e11d48",
            }}
          />
        </div>
      </div>
    </article>
  );
}

export function ProKpiMetricDeck({
  title = "Executive KPI Deck",
  metrics = DEFAULT_METRICS,
  period,
  defaultPeriod = "30D",
  onPeriodChange,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProKpiMetricDeckProps) {
  const uid = useId();
  const { spring } = useProMotion();

  const [activePeriod, setActivePeriod] = useControllable<KpiPeriod>(
    period,
    defaultPeriod,
    onPeriodChange,
  );

  if (state !== "ready" || metrics.length === 0) {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state === "ready" ? "empty" : state}
          title={
            state === "loading"
              ? "Syncing executive telemetry rollups…"
              : state === "error"
                ? "KPI warehouse snapshot failed"
                : "No KPI metrics configured"
          }
          detail={
            state === "error"
              ? "Unable to materialize revenue and SLO rollups for the selected period."
              : state === "empty"
                ? "Pass at least one metric item to display the KPI deck."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  return (
    <ProShell
      className={`@container flex h-full max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      {/* Header + Shared Spring Period Switcher */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--accent-soft)] text-[var(--accent)]">
            <BarChart3 size={13} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
              {title}
            </h3>
            <p className="truncate text-[10px] text-[var(--muted)]">
              Hover or scrub any sparkline to inspect daily snapshots
            </p>
          </div>
        </div>

        {/* Shared 7D / 30D / 90D Spring Pill Switcher */}
        <div
          role="radiogroup"
          aria-label="Select KPI comparison period"
          className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5"
        >
          {PERIODS.map((p) => {
            const isSelected = activePeriod === p;
            return (
              <button
                key={p}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={disabled}
                onClick={() => setActivePeriod(p)}
                className={`relative rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold transition-colors ${
                  isSelected
                    ? "text-[var(--fg)]"
                    : "text-[var(--muted)] hover:text-[var(--fg-2)]"
                } disabled:cursor-not-allowed`}
              >
                {isSelected && (
                  <motion.span
                    layoutId={`${uid}-period-pill`}
                    transition={spring}
                    className="absolute inset-0 rounded-full border border-[var(--border-hi)] bg-[var(--surface-3)]"
                  />
                )}
                <span className="relative z-10">{p}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4 Architectural KPI Cards Grid */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2 overflow-y-auto p-2.5 @[310px]:grid-cols-2 @[740px]:grid-cols-4">
        {metrics.map((metric) => (
          <KpiMetricCard
            key={`${metric.id}-${activePeriod}`}
            metric={metric}
            period={activePeriod}
            uid={uid}
            disabled={disabled}
          />
        ))}
      </div>
    </ProShell>
  );
}

export default ProKpiMetricDeck;
