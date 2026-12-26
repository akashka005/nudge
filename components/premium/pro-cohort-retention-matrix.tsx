"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { motion } from "motion/react";
import {
  Check,
  Copy,
  Download,
  Grid2x2,
  Percent,
  TrendingDown,
  TrendingUp,
  Users,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type CohortMetricMode = "percent" | "users";

export interface CohortRow {
  id: string;
  label: string;
  initialUsers: number;
  /** Retention percentages (0..100) for W0..Wn; length shrinks triangularly for newer cohorts. */
  retentionPct: number[];
}

export interface ProCohortRetentionMatrixProps {
  title?: string;
  cohorts?: CohortRow[];
  metricMode?: CohortMetricMode;
  defaultMetricMode?: CohortMetricMode;
  onMetricModeChange?: (mode: CohortMetricMode) => void;
  onExportCsv?: (csv: string) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

const WEEK_HEADERS = ["W0", "W1", "W2", "W3", "W4", "W5", "W6", "W7"] as const;

const DEFAULT_COHORTS: CohortRow[] = [
  {
    id: "c-dec16",
    label: "Dec 16",
    initialUsers: 1420,
    retentionPct: [100, 74.2, 62.8, 55.4, 51.1, 48.3, 46.2, 44.8],
  },
  {
    id: "c-dec23",
    label: "Dec 23",
    initialUsers: 1580,
    retentionPct: [100, 76.5, 65.1, 58.0, 53.6, 50.9, 49.1],
  },
  {
    id: "c-dec30",
    label: "Dec 30",
    initialUsers: 1310,
    retentionPct: [100, 71.8, 59.4, 52.3, 48.2, 45.7],
  },
  {
    id: "c-jan06",
    label: "Jan 06",
    initialUsers: 1840,
    retentionPct: [100, 81.4, 71.2, 64.9, 60.5],
  },
  {
    id: "c-jan13",
    label: "Jan 13",
    initialUsers: 2050,
    retentionPct: [100, 83.6, 74.0, 68.1],
  },
  {
    id: "c-jan20",
    label: "Jan 20",
    initialUsers: 2290,
    retentionPct: [100, 85.2, 76.8],
  },
];

function computeRetainedUsers(initialUsers: number, pct: number): number {
  return Math.round((initialUsers * pct) / 100);
}

/** Monochrome-to-accent luminance ramp preserving WCAG AA contrast in both themes. */
function getHeatmapCellStyle(pct: number): {
  backgroundColor: string;
  color: string;
} {
  const clamped = Math.max(0, Math.min(100, pct));
  // Smooth perceptual curve from surface-2 neutral to vibrant --accent
  const mixPct =
    clamped >= 99
      ? 92
      : Math.round(10 + Math.pow(clamped / 100, 1.35) * 76);

  const highIntensity = mixPct >= 56;
  return {
    backgroundColor: `color-mix(in srgb, var(--accent) ${mixPct}%, var(--surface-2))`,
    color: highIntensity ? "var(--accent-fg)" : "var(--fg)",
  };
}

function buildCsv(cohorts: CohortRow[], mode: CohortMetricMode): string {
  const header = ["Cohort", "Users", ...WEEK_HEADERS].join(",");
  const lines = cohorts.map((row) => {
    const cells = WEEK_HEADERS.map((_, colIdx) => {
      const pct = row.retentionPct[colIdx];
      if (pct === undefined) return "";
      return mode === "percent"
        ? `${pct.toFixed(1)}%`
        : String(computeRetainedUsers(row.initialUsers, pct));
    });
    return [row.label, String(row.initialUsers), ...cells].join(",");
  });
  return [header, ...lines].join("\n");
}

export function ProCohortRetentionMatrix({
  title = "Cohort Retention Matrix",
  cohorts = DEFAULT_COHORTS,
  metricMode,
  defaultMetricMode = "percent",
  onMetricModeChange,
  onExportCsv,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProCohortRetentionMatrixProps) {
  const uid = useId();
  const { spring, snappy, reduced } = useProMotion();

  const [mode, setMode] = useControllable<CohortMetricMode>(
    metricMode,
    defaultMetricMode,
    onMetricModeChange,
  );

  const [activeCoord, setActiveCoord] = useState<{
    rowIdx: number;
    colIdx: number;
  } | null>(null);
  const [pinnedCoord, setPinnedCoord] = useState<{
    rowIdx: number;
    colIdx: number;
  } | null>(null);
  const [feedback, setFeedback] = useState<"copied" | "downloaded" | null>(
    null,
  );

  const feedbackTimerRef = useRef<number | null>(null);
  const cellRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  // Weighted benchmark retention per week column
  const columnAverages = useMemo(() => {
    return WEEK_HEADERS.map((_, colIdx) => {
      let weightedSum = 0;
      let totalUsers = 0;
      for (const cohort of cohorts) {
        const pct = cohort.retentionPct[colIdx];
        if (pct !== undefined) {
          weightedSum += pct * cohort.initialUsers;
          totalUsers += cohort.initialUsers;
        }
      }
      return totalUsers > 0 ? weightedSum / totalUsers : null;
    });
  }, [cohorts]);

  const totalAcquired = useMemo(
    () => cohorts.reduce((sum, c) => sum + c.initialUsers, 0),
    [cohorts],
  );

  const triggerFeedback = useCallback((kind: "copied" | "downloaded") => {
    setFeedback(kind);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback(null);
    }, 1800);
  }, []);

  const handleDownloadCsv = useCallback(() => {
    if (disabled) return;
    const csv = buildCsv(cohorts, mode);
    onExportCsv?.(csv);
    if (typeof window !== "undefined" && typeof Blob !== "undefined") {
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `cohort-retention-${mode}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }
    triggerFeedback("downloaded");
  }, [disabled, cohorts, mode, onExportCsv, triggerFeedback]);

  const handleCopyCsv = useCallback(() => {
    if (disabled) return;
    const csv = buildCsv(cohorts, mode);
    onExportCsv?.(csv);
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(csv).catch(() => undefined);
    }
    triggerFeedback("copied");
  }, [disabled, cohorts, mode, onExportCsv, triggerFeedback]);

  const handleCellKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, rowIdx: number, colIdx: number) => {
      if (disabled) return;
      let nextRow = rowIdx;
      let nextCol = colIdx;

      if (e.key === "ArrowRight") {
        e.preventDefault();
        const maxCol = cohorts[rowIdx].retentionPct.length - 1;
        nextCol = Math.min(maxCol, colIdx + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        nextCol = Math.max(0, colIdx - 1);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        for (let r = rowIdx + 1; r < cohorts.length; r++) {
          if (cohorts[r].retentionPct[colIdx] !== undefined) {
            nextRow = r;
            break;
          }
        }
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        for (let r = rowIdx - 1; r >= 0; r--) {
          if (cohorts[r].retentionPct[colIdx] !== undefined) {
            nextRow = r;
            break;
          }
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        setPinnedCoord(null);
        setActiveCoord(null);
        return;
      } else {
        return;
      }

      const target = cellRefs.current.get(`${nextRow}-${nextCol}`);
      if (target) {
        target.focus();
        setActiveCoord({ rowIdx: nextRow, colIdx: nextCol });
      }
    },
    [disabled, cohorts],
  );

  if (state !== "ready" || cohorts.length === 0) {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state === "ready" ? "empty" : state}
          title={
            state === "loading"
              ? "Aggregating weekly retention cohorts…"
              : state === "error"
                ? "Cohort warehouse query failed"
                : "No cohort records found"
          }
          detail={
            state === "error"
              ? "Analytics query exceeded timeout while computing W0–W7 windows."
              : state === "empty"
                ? "Supply cohort rows to inspect retention decay and velocity."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const crosshair = activeCoord ?? pinnedCoord;
  const inspectedRow = crosshair ? cohorts[crosshair.rowIdx] : null;
  const inspectedPct =
    inspectedRow && crosshair
      ? inspectedRow.retentionPct[crosshair.colIdx]
      : undefined;
  const prevWeekPct =
    inspectedRow && crosshair && crosshair.colIdx > 0
      ? inspectedRow.retentionPct[crosshair.colIdx - 1]
      : undefined;
  const velocityDelta =
    inspectedPct !== undefined && prevWeekPct !== undefined
      ? inspectedPct - prevWeekPct
      : null;
  const benchmarkPct =
    crosshair !== null ? columnAverages[crosshair.colIdx] : null;
  const vsBenchmark =
    inspectedPct !== undefined && benchmarkPct !== null
      ? inspectedPct - benchmarkPct
      : null;

  return (
    <ProShell
      className={`@container flex h-full max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      {/* Top Header */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--accent-soft)] text-[var(--accent)]">
            <Grid2x2 size={13} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
              {title}
            </h3>
            <p className="truncate font-mono text-[10px] text-[var(--muted)]">
              {cohorts.length} cohorts · {totalAcquired.toLocaleString("en-US")}{" "}
              users · W0–W7
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* % Retained vs Users Toggle */}
          <div
            role="radiogroup"
            aria-label="Retention display unit"
            className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5"
          >
            {(
              [
                { id: "percent", label: "%", full: "% Retained", icon: Percent },
                { id: "users", label: "Users", full: "Users", icon: Users },
              ] as const
            ).map((opt) => {
              const isSelected = mode === opt.id;
              const Icon = opt.icon;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={disabled}
                  onClick={() => setMode(opt.id)}
                  className={`relative inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                    isSelected
                      ? "text-[var(--fg)]"
                      : "text-[var(--muted)] hover:text-[var(--fg-2)]"
                  } disabled:cursor-not-allowed`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId={`${uid}-mode-pill`}
                      transition={spring}
                      className="absolute inset-0 rounded-full border border-[var(--border-hi)] bg-[var(--surface-3)]"
                    />
                  )}
                  <Icon size={9.5} className="relative z-10" aria-hidden="true" />
                  <span className="relative z-10 hidden @[430px]:inline">
                    {opt.full}
                  </span>
                  <span className="relative z-10 @[430px]:hidden">
                    {opt.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 1-Click CSV Copy & Download */}
          <motion.button
            type="button"
            whileTap={reduced ? undefined : { scale: 0.94 }}
            transition={snappy}
            disabled={disabled}
            onClick={handleCopyCsv}
            aria-label="Copy cohort CSV to clipboard"
            title="Copy CSV"
            className="inline-flex h-6 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-1.5 text-[10px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed"
          >
            {feedback === "copied" ? (
              <Check size={11} className="text-emerald-500" aria-hidden="true" />
            ) : (
              <Copy size={11} aria-hidden="true" />
            )}
          </motion.button>

          <motion.button
            type="button"
            whileTap={reduced ? undefined : { scale: 0.94 }}
            transition={snappy}
            disabled={disabled}
            onClick={handleDownloadCsv}
            aria-label="Download cohort CSV"
            title="Export CSV"
            className="inline-flex h-6 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-[10px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed"
          >
            {feedback === "downloaded" ? (
              <Check size={11} className="text-emerald-500" aria-hidden="true" />
            ) : (
              <Download size={11} aria-hidden="true" />
            )}
            <span className="hidden @[400px]:inline">
              {feedback === "downloaded" ? "Saved" : "CSV"}
            </span>
          </motion.button>
        </div>
      </div>

      {/* Triangular Heatmap Matrix */}
      <div
        className="min-h-0 flex-1 overflow-auto p-2.5"
        onMouseLeave={() => setActiveCoord(null)}
      >
        <div
          role="grid"
          aria-label={title}
          className="min-w-[448px] space-y-1"
        >
          {/* Column Header Row */}
          <div
            role="row"
            className="grid items-center gap-1 text-[10px] font-semibold"
            style={{
              gridTemplateColumns:
                "minmax(68px, 1.15fr) 46px repeat(8, minmax(36px, 1fr))",
            }}
          >
            <div
              role="columnheader"
              className="px-1.5 text-left text-[var(--muted)]"
            >
              Cohort
            </div>
            <div
              role="columnheader"
              className="px-1 text-right font-mono text-[var(--muted)]"
            >
              Size
            </div>
            {WEEK_HEADERS.map((wk, colIdx) => {
              const isColHot = crosshair?.colIdx === colIdx;
              return (
                <div
                  key={wk}
                  role="columnheader"
                  className={`rounded-md py-1 text-center font-mono transition-colors ${
                    isColHot
                      ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                      : "text-[var(--muted)]"
                  }`}
                >
                  {wk}
                </div>
              );
            })}
          </div>

          {/* Cohort Rows */}
          {cohorts.map((cohort, rowIdx) => {
            const isRowHot = crosshair?.rowIdx === rowIdx;
            return (
              <div
                key={cohort.id}
                role="row"
                className="grid items-center gap-1"
                style={{
                  gridTemplateColumns:
                    "minmax(68px, 1.15fr) 46px repeat(8, minmax(36px, 1fr))",
                }}
              >
                {/* Cohort Label */}
                <div
                  role="rowheader"
                  className={`truncate rounded-md px-1.5 py-1 text-[11px] font-medium transition-colors ${
                    isRowHot
                      ? "bg-[var(--accent-soft)]/70 font-semibold text-[var(--fg)]"
                      : "text-[var(--fg-2)]"
                  }`}
                >
                  {cohort.label}
                </div>

                {/* Initial Users */}
                <div
                  className={`px-1 text-right font-mono text-[10px] tabular-nums transition-colors ${
                    isRowHot
                      ? "font-semibold text-[var(--fg)]"
                      : "text-[var(--muted)]"
                  }`}
                >
                  {cohort.initialUsers.toLocaleString("en-US")}
                </div>

                {/* W0..W7 Cells */}
                {WEEK_HEADERS.map((wk, colIdx) => {
                  const pct = cohort.retentionPct[colIdx];
                  if (pct === undefined) {
                    const isColHot = crosshair?.colIdx === colIdx;
                    return (
                      <div
                        key={wk}
                        role="gridcell"
                        aria-disabled="true"
                        className={`flex h-7 items-center justify-center rounded-md border border-dashed text-[10px] text-[var(--muted-2)]/60 ${
                          isRowHot || isColHot
                            ? "border-[var(--border-hi)] bg-[var(--surface-2)]/40"
                            : "border-[var(--border)]/60 bg-[var(--surface-2)]/15"
                        }`}
                      >
                        ·
                      </div>
                    );
                  }

                  const users = computeRetainedUsers(cohort.initialUsers, pct);
                  const isExact =
                    crosshair?.rowIdx === rowIdx && crosshair?.colIdx === colIdx;
                  const isCrosshairLine =
                    crosshair !== null &&
                    (crosshair.rowIdx === rowIdx || crosshair.colIdx === colIdx);
                  const isDimmed = crosshair !== null && !isCrosshairLine;
                  const colors = getHeatmapCellStyle(pct);

                  return (
                    <button
                      key={wk}
                      ref={(el) => {
                        const k = `${rowIdx}-${colIdx}`;
                        if (el) cellRefs.current.set(k, el);
                        else cellRefs.current.delete(k);
                      }}
                      type="button"
                      role="gridcell"
                      disabled={disabled}
                      aria-selected={isExact}
                      aria-label={`${cohort.label} ${wk}: ${pct.toFixed(1)}% retained, ${users.toLocaleString("en-US")} of ${cohort.initialUsers.toLocaleString("en-US")} users`}
                      onMouseEnter={() => setActiveCoord({ rowIdx, colIdx })}
                      onFocus={() => setActiveCoord({ rowIdx, colIdx })}
                      onClick={() =>
                        setPinnedCoord((prev) =>
                          prev?.rowIdx === rowIdx && prev?.colIdx === colIdx
                            ? null
                            : { rowIdx, colIdx },
                        )
                      }
                      onKeyDown={(e) => handleCellKeyDown(e, rowIdx, colIdx)}
                      style={{
                        backgroundColor: colors.backgroundColor,
                        color: colors.color,
                      }}
                      className={`relative flex h-7 items-center justify-center rounded-md font-mono text-[10.5px] font-semibold tabular-nums transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--fg)] disabled:cursor-not-allowed ${
                        isExact
                          ? "z-10 scale-[1.06] ring-2 ring-[var(--fg)] shadow-sm"
                          : isCrosshairLine
                            ? "ring-1 ring-[var(--border-hi)]"
                            : ""
                      } ${isDimmed ? "opacity-45" : "opacity-100"}`}
                    >
                      {mode === "percent"
                        ? `${Math.round(pct)}%`
                        : users >= 1000
                          ? `${(users / 1000).toFixed(1)}k`
                          : users}
                    </button>
                  );
                })}
              </div>
            );
          })}

          {/* Weighted Average Benchmark Row */}
          <div
            role="row"
            className="grid items-center gap-1 border-t border-[var(--border)] pt-1.5"
            style={{
              gridTemplateColumns:
                "minmax(68px, 1.15fr) 46px repeat(8, minmax(36px, 1fr))",
            }}
          >
            <div
              role="rowheader"
              className="px-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]"
            >
              Avg
            </div>
            <div className="px-1 text-right font-mono text-[9.5px] text-[var(--muted-2)]">
              wtd
            </div>
            {columnAverages.map((avg, colIdx) => {
              const isColHot = crosshair?.colIdx === colIdx;
              return (
                <div
                  key={WEEK_HEADERS[colIdx]}
                  role="gridcell"
                  className={`flex h-6 items-center justify-center rounded-md font-mono text-[10px] font-semibold tabular-nums transition-colors ${
                    isColHot
                      ? "bg-[var(--surface-3)] text-[var(--accent)]"
                      : "bg-[var(--surface-2)]/70 text-[var(--fg-2)]"
                  }`}
                >
                  {avg !== null ? `${avg.toFixed(0)}%` : "—"}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Synchronized Inspection & Luminance Scale Footer */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-2)]/75 px-3 py-1.5 text-[10.5px]">
        {inspectedRow && crosshair && inspectedPct !== undefined ? (
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono tabular-nums">
            <span className="font-sans font-semibold text-[var(--fg)]">
              {inspectedRow.label} · {WEEK_HEADERS[crosshair.colIdx]}
            </span>
            <span className="text-[var(--accent)] font-semibold">
              {inspectedPct.toFixed(1)}%
            </span>
            <span className="text-[var(--muted)]">
              {computeRetainedUsers(
                inspectedRow.initialUsers,
                inspectedPct,
              ).toLocaleString("en-US")}
              /{inspectedRow.initialUsers.toLocaleString("en-US")}
            </span>
            {velocityDelta !== null && (
              <span className="inline-flex items-center gap-0.5 text-[var(--muted)]">
                <TrendingDown size={10} aria-hidden="true" />
                {velocityDelta.toFixed(1)}pp WoW
              </span>
            )}
            {vsBenchmark !== null && crosshair.colIdx > 0 && (
              <span
                className="inline-flex items-center gap-0.5 font-semibold"
                style={{
                  color:
                    vsBenchmark >= 0
                      ? "color-mix(in srgb, #10b981 68%, var(--fg))"
                      : "color-mix(in srgb, #e11d48 70%, var(--fg))",
                }}
              >
                {vsBenchmark >= 0 ? (
                  <TrendingUp size={10} aria-hidden="true" />
                ) : (
                  <TrendingDown size={10} aria-hidden="true" />
                )}
                {vsBenchmark >= 0 ? "+" : ""}
                {vsBenchmark.toFixed(1)}pp vs avg
              </span>
            )}
          </div>
        ) : (
          <span className="text-[var(--muted)]">
            Hover or arrow-focus any cell to inspect retention velocity
          </span>
        )}

        {/* Monochrome-to-Accent Ramp Legend */}
        <div
          className="hidden items-center gap-1 font-mono text-[9px] text-[var(--muted)] @[460px]:flex"
          aria-hidden="true"
        >
          <span>Low</span>
          {[20, 42, 62, 80, 100].map((v) => (
            <span
              key={v}
              className="h-2.5 w-3 rounded-[3px] border border-[var(--border)]"
              style={{ backgroundColor: getHeatmapCellStyle(v).backgroundColor }}
            />
          ))}
          <span>100%</span>
        </div>
      </div>
    </ProShell>
  );
}

export default ProCohortRetentionMatrix;
