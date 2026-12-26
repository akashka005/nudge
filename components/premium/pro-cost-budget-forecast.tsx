"use client";

import { useEffect, useId, useMemo } from "react";
import { AnimatePresence, motion, useSpring, useTransform } from "motion/react";
import {
  AlertOctagon,
  AlertTriangle,
  ArrowDownRight,
  Cpu,
  Gauge,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type ModelTierId = "frontier" | "balanced" | "fast";

export interface ModelTierConfig {
  id: ModelTierId;
  name: string;
  modelLabel: string;
  inputPer1M: number;
  cachedInputPer1M: number;
  outputPer1M: number;
  avgLatencyMs: number;
}

export interface ProCostBudgetForecastProps {
  title?: string;
  tiers?: ModelTierConfig[];
  selectedTier?: ModelTierId;
  defaultSelectedTier?: ModelTierId;
  onTierChange?: (tier: ModelTierId) => void;
  dailyRequests?: number;
  defaultDailyRequests?: number;
  onDailyRequestsChange?: (requests: number) => void;
  cacheHitRate?: number;
  defaultCacheHitRate?: number;
  onCacheHitRateChange?: (pct: number) => void;
  monthlyBudget?: number;
  defaultMonthlyBudget?: number;
  onMonthlyBudgetChange?: (usd: number) => void;
  avgInputTokens?: number;
  avgOutputTokens?: number;
  state?: "ready" | "loading" | "empty" | "error";
  onRetry?: () => void;
  disabled?: boolean;
  className?: string;
}

const DEFAULT_TIERS: ModelTierConfig[] = [
  {
    id: "frontier",
    name: "Frontier",
    modelLabel: "Reasoning Pro",
    inputPer1M: 5.0,
    cachedInputPer1M: 0.5,
    outputPer1M: 25.0,
    avgLatencyMs: 1420,
  },
  {
    id: "balanced",
    name: "Balanced",
    modelLabel: "Production Core",
    inputPer1M: 1.5,
    cachedInputPer1M: 0.15,
    outputPer1M: 7.5,
    avgLatencyMs: 580,
  },
  {
    id: "fast",
    name: "Fast",
    modelLabel: "Edge Flash",
    inputPer1M: 0.25,
    cachedInputPer1M: 0.025,
    outputPer1M: 1.0,
    avgLatencyMs: 195,
  },
];

interface CostBreakdown {
  uncachedInputUsd: number;
  cachedInputUsd: number;
  outputUsd: number;
  totalMonthlyUsd: number;
  cacheSavingsUsd: number;
  monthlyTokensM: number;
}

function calculateMonthlyCost(
  tier: ModelTierConfig,
  dailyRequests: number,
  cacheHitRate: number,
  avgInputTokens: number,
  avgOutputTokens: number,
): CostBreakdown {
  const monthlyReq = dailyRequests * 30;
  const hitFraction = Math.min(0.95, Math.max(0, cacheHitRate / 100));
  const uncachedTokens = monthlyReq * avgInputTokens * (1 - hitFraction);
  const cachedTokens = monthlyReq * avgInputTokens * hitFraction;
  const outputTokens = monthlyReq * avgOutputTokens;

  const uncachedInputUsd = (uncachedTokens / 1_000_000) * tier.inputPer1M;
  const cachedInputUsd = (cachedTokens / 1_000_000) * tier.cachedInputPer1M;
  const outputUsd = (outputTokens / 1_000_000) * tier.outputPer1M;
  const totalMonthlyUsd = uncachedInputUsd + cachedInputUsd + outputUsd;

  const uncachedBaselineInputUsd =
    ((monthlyReq * avgInputTokens) / 1_000_000) * tier.inputPer1M;
  const cacheSavingsUsd = Math.max(
    0,
    uncachedBaselineInputUsd - (uncachedInputUsd + cachedInputUsd),
  );

  return {
    uncachedInputUsd,
    cachedInputUsd,
    outputUsd,
    totalMonthlyUsd,
    cacheSavingsUsd,
    monthlyTokensM: (monthlyReq * (avgInputTokens + avgOutputTokens)) / 1_000_000,
  };
}

function formatUsd(val: number): string {
  if (val >= 1000) {
    return `$${Math.round(val).toLocaleString("en-US")}`;
  }
  if (val >= 100) {
    return `$${val.toFixed(0)}`;
  }
  return `$${val.toFixed(2)}`;
}

function formatCompactCount(n: number): string {
  if (n >= 1000) {
    const k = n / 1000;
    return `${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return String(n);
}

function AnimatedBurnCounter({
  value,
  reduced,
}: {
  value: number;
  reduced: boolean;
}) {
  const springVal = useSpring(value, {
    stiffness: reduced ? 1000 : 210,
    damping: reduced ? 100 : 28,
    mass: 0.7,
  });

  useEffect(() => {
    springVal.set(value);
  }, [springVal, value]);

  const formatted = useTransform(springVal, (latest) => formatUsd(Math.max(0, latest)));

  return <motion.span>{formatted}</motion.span>;
}

export default function ProCostBudgetForecast({
  title = "Token & Cost Budget Forecaster",
  tiers = DEFAULT_TIERS,
  selectedTier,
  defaultSelectedTier = "balanced",
  onTierChange,
  dailyRequests,
  defaultDailyRequests = 14000,
  onDailyRequestsChange,
  cacheHitRate,
  defaultCacheHitRate = 55,
  onCacheHitRateChange,
  monthlyBudget,
  defaultMonthlyBudget = 2400,
  onMonthlyBudgetChange,
  avgInputTokens = 2800,
  avgOutputTokens = 650,
  state = "ready",
  onRetry,
  disabled = false,
  className = "",
}: ProCostBudgetForecastProps) {
  const uid = useId();
  const { spring, snappy, reduced } = useProMotion();

  const [activeTierId, setActiveTierId] = useControllable<ModelTierId>(
    selectedTier,
    defaultSelectedTier,
    onTierChange,
  );

  const [reqPerDay, setReqPerDay] = useControllable<number>(
    dailyRequests,
    defaultDailyRequests,
    onDailyRequestsChange,
  );

  const [cachePct, setCachePct] = useControllable<number>(
    cacheHitRate,
    defaultCacheHitRate,
    onCacheHitRateChange,
  );

  const [budgetCap, setBudgetCap] = useControllable<number>(
    monthlyBudget,
    defaultMonthlyBudget,
    onMonthlyBudgetChange,
  );

  const tierCosts = useMemo(() => {
    return tiers.map((tier) => ({
      tier,
      breakdown: calculateMonthlyCost(
        tier,
        reqPerDay,
        cachePct,
        avgInputTokens,
        avgOutputTokens,
      ),
    }));
  }, [tiers, reqPerDay, cachePct, avgInputTokens, avgOutputTokens]);

  const activeEntry = useMemo(() => {
    return (
      tierCosts.find((entry) => entry.tier.id === activeTierId) ?? tierCosts[0]
    );
  }, [tierCosts, activeTierId]);

  const affordableAlternative = useMemo(() => {
    return [...tierCosts]
      .reverse()
      .find(
        (entry) =>
          entry.tier.id !== activeEntry?.tier.id &&
          entry.breakdown.totalMonthlyUsd <= budgetCap,
      );
  }, [tierCosts, activeEntry, budgetCap]);

  if (state !== "ready" || !activeEntry) {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state === "ready" ? "empty" : state}
          title={
            state === "loading"
              ? "Calculating token pricing projections…"
              : state === "error"
                ? "Pricing catalog unavailable"
                : "No model tiers configured"
          }
          detail={
            state === "error"
              ? "Unable to fetch latest per-million token rates for budget estimation."
              : state === "empty"
                ? "Supply at least one model tier configuration to forecast burn."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const { tier, breakdown } = activeEntry;
  const utilization = budgetCap > 0 ? breakdown.totalMonthlyUsd / budgetCap : 0;
  const breakerStatus: "healthy" | "warning" | "breached" =
    utilization > 1 ? "breached" : utilization >= 0.8 ? "warning" : "healthy";

  const statusColor =
    breakerStatus === "breached"
      ? "color-mix(in srgb, #e11d48 70%, var(--fg))"
      : breakerStatus === "warning"
        ? "color-mix(in srgb, #d97706 70%, var(--fg))"
        : "color-mix(in srgb, #10b981 66%, var(--fg))";

  const statusBg =
    breakerStatus === "breached"
      ? "color-mix(in srgb, #e11d48 13%, transparent)"
      : breakerStatus === "warning"
        ? "color-mix(in srgb, #d97706 13%, transparent)"
        : "color-mix(in srgb, #10b981 12%, transparent)";

  const statusBorder =
    breakerStatus === "breached"
      ? "color-mix(in srgb, #e11d48 38%, transparent)"
      : breakerStatus === "warning"
        ? "color-mix(in srgb, #d97706 38%, transparent)"
        : "color-mix(in srgb, #10b981 30%, transparent)";

  const safeTotal = Math.max(breakdown.totalMonthlyUsd, 0.0001);
  const uncachedShare = (breakdown.uncachedInputUsd / safeTotal) * 100;
  const cachedShare = (breakdown.cachedInputUsd / safeTotal) * 100;
  const outputShare = (breakdown.outputUsd / safeTotal) * 100;

  const capFillPct = Math.min(100, utilization * 100);
  const overageUsd = Math.max(0, breakdown.totalMonthlyUsd - budgetCap);
  const overagePct = Math.max(0, Math.round((utilization - 1) * 100));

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
            <Gauge size={13} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
              {title}
            </h3>
            <p className="truncate font-mono text-[10px] text-[var(--muted)]">
              {avgInputTokens.toLocaleString()} in ·{" "}
              {avgOutputTokens.toLocaleString()} out ·{" "}
              {breakdown.monthlyTokensM.toFixed(0)}M tok/mo
            </p>
          </div>
        </div>

        <span
          className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold"
          style={{
            color: statusColor,
            backgroundColor: statusBg,
            borderColor: statusBorder,
          }}
        >
          {breakerStatus === "breached" ? (
            <AlertOctagon size={10} aria-hidden="true" />
          ) : breakerStatus === "warning" ? (
            <AlertTriangle size={10} aria-hidden="true" />
          ) : (
            <ShieldCheck size={10} aria-hidden="true" />
          )}
          <span>
            {breakerStatus === "breached"
              ? `Over Cap +${overagePct}%`
              : breakerStatus === "warning"
                ? `${Math.round(utilization * 100)}% of Cap`
                : "Within Budget"}
          </span>
        </span>
      </div>

      {/* Scrollable Body */}
      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
        {/* 3-Tier Comparison Selector */}
        <div
          role="radiogroup"
          aria-label="Select LLM model tier"
          className="grid grid-cols-3 gap-1.5"
        >
          {tierCosts.map(({ tier: item, breakdown: itemCost }) => {
            const isActive = item.id === tier.id;
            const exceeds = itemCost.totalMonthlyUsd > budgetCap;
            const Icon =
              item.id === "frontier"
                ? Sparkles
                : item.id === "balanced"
                  ? Cpu
                  : Zap;

            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={isActive}
                disabled={disabled}
                onClick={() => setActiveTierId(item.id)}
                className={`relative flex flex-col items-start rounded-xl border px-2.5 py-2 text-left transition-colors ${
                  isActive
                    ? "border-[var(--border-hi)] text-[var(--fg)]"
                    : "border-[var(--border)] bg-[var(--surface-2)]/40 text-[var(--muted)] hover:border-[var(--border-hi)] hover:text-[var(--fg-2)]"
                } disabled:cursor-not-allowed`}
              >
                {isActive && (
                  <motion.span
                    layoutId={`${uid}-tier-bg`}
                    transition={spring}
                    className="pointer-events-none absolute inset-0 rounded-xl bg-[var(--surface-2)] shadow-xs"
                  />
                )}
                <div className="relative z-10 flex w-full items-center justify-between gap-1">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold">
                    <Icon
                      size={11}
                      className={isActive ? "text-[var(--accent)]" : ""}
                      aria-hidden="true"
                    />
                    {item.name}
                  </span>
                  {exceeds && (
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500"
                      title="Exceeds monthly cap"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <span className="relative z-10 mt-0.5 font-mono text-[11px] font-semibold tabular-nums text-[var(--fg)]">
                  {formatUsd(itemCost.totalMonthlyUsd)}
                  <span className="text-[9.5px] font-normal text-[var(--muted)]">
                    /mo
                  </span>
                </span>
                <span className="relative z-10 hidden truncate text-[9.5px] text-[var(--muted)] @[440px]:block">
                  ${item.inputPer1M} / ${item.outputPer1M} per 1M
                </span>
              </button>
            );
          })}
        </div>

        {/* Animated Monthly Burn + Stacked Breakdown */}
        <div
          className="rounded-xl border p-3 transition-colors"
          style={{
            borderColor:
              breakerStatus === "healthy" ? "var(--border)" : statusBorder,
            backgroundColor:
              breakerStatus === "healthy"
                ? "var(--surface-2)"
                : statusBg,
          }}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                Projected Monthly Burn · {tier.modelLabel}
              </span>
              <div className="mt-0.5 flex items-baseline gap-2">
                <span className="font-mono text-[24px] font-bold tracking-tight tabular-nums text-[var(--fg)]">
                  <AnimatedBurnCounter
                    value={breakdown.totalMonthlyUsd}
                    reduced={reduced}
                  />
                </span>
                <span className="font-mono text-[11px] text-[var(--muted)]">
                  / {formatUsd(budgetCap)} cap
                </span>
              </div>
            </div>

            {breakdown.cacheSavingsUsd > 1 && (
              <span
                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums"
                style={{
                  color: "color-mix(in srgb, #10b981 66%, var(--fg))",
                  backgroundColor: "color-mix(in srgb, #10b981 12%, transparent)",
                  borderColor: "color-mix(in srgb, #10b981 30%, transparent)",
                }}
              >
                <ArrowDownRight size={10} aria-hidden="true" />
                Saved {formatUsd(breakdown.cacheSavingsUsd)} via cache
              </span>
            )}
          </div>

          {/* Stacked Cost Breakdown Bar */}
          <div className="mt-2.5">
            <div
              className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-3)]"
              role="img"
              aria-label={`Cost split: ${Math.round(uncachedShare)}% uncached input, ${Math.round(cachedShare)}% cached prompt, ${Math.round(outputShare)}% output`}
            >
              <motion.div
                animate={{ width: `${uncachedShare}%` }}
                transition={spring}
                className="h-full bg-[var(--fg-2)]"
                title={`Uncached Input: ${formatUsd(breakdown.uncachedInputUsd)}`}
              />
              <motion.div
                animate={{ width: `${cachedShare}%` }}
                transition={spring}
                className="h-full bg-emerald-500"
                title={`Cached Prompt: ${formatUsd(breakdown.cachedInputUsd)}`}
              />
              <motion.div
                animate={{ width: `${outputShare}%` }}
                transition={spring}
                className="h-full bg-[var(--accent)]"
                title={`Output Generation: ${formatUsd(breakdown.outputUsd)}`}
              />
            </div>

            <div className="mt-2 grid grid-cols-3 gap-1.5 text-[10px]">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--fg-2)]" />
                <span className="truncate text-[var(--muted)]">Input</span>
                <span className="ml-auto font-mono font-medium tabular-nums text-[var(--fg)]">
                  {formatUsd(breakdown.uncachedInputUsd)}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                <span className="truncate text-[var(--muted)]">Cached</span>
                <span className="ml-auto font-mono font-medium tabular-nums text-[var(--fg)]">
                  {formatUsd(breakdown.cachedInputUsd)}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]" />
                <span className="truncate text-[var(--muted)]">Output</span>
                <span className="ml-auto font-mono font-medium tabular-nums text-[var(--fg)]">
                  {formatUsd(breakdown.outputUsd)}
                </span>
              </div>
            </div>
          </div>

          {/* Breaker Utilization Rail */}
          <div className="mt-2.5 border-t border-[var(--border)] pt-2">
            <div className="mb-1 flex items-center justify-between text-[10px]">
              <span className="font-medium text-[var(--muted)]">
                Hard Budget Breaker Utilization
              </span>
              <span
                className="font-mono font-semibold tabular-nums"
                style={{ color: statusColor }}
              >
                {Math.round(utilization * 100)}%
              </span>
            </div>
            <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
              <motion.div
                animate={{ width: `${capFillPct}%` }}
                transition={spring}
                className="h-full rounded-full"
                style={{
                  backgroundColor:
                    breakerStatus === "breached"
                      ? "#e11d48"
                      : breakerStatus === "warning"
                        ? "#d97706"
                        : "#10b981",
                }}
              />
            </div>
          </div>
        </div>

        {/* Breaker Alert Callout */}
        <AnimatePresence initial={false}>
          {breakerStatus !== "healthy" && (
            <motion.div
              key={breakerStatus}
              role="alert"
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={snappy}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[11px]"
              style={{
                color: statusColor,
                backgroundColor: statusBg,
                borderColor: statusBorder,
              }}
            >
              <div className="flex min-w-0 items-center gap-2">
                <ShieldAlert size={14} className="shrink-0" aria-hidden="true" />
                <span className="leading-snug">
                  {breakerStatus === "breached"
                    ? `Hard Breaker Tripped: exceeds cap by ${formatUsd(overageUsd)}/mo. Requests will throttle or fail over.`
                    : `Approaching Breaker: ${Math.round(utilization * 100)}% of monthly cap allocated.`}
                </span>
              </div>
              {breakerStatus === "breached" && affordableAlternative && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setActiveTierId(affordableAlternative.tier.id)}
                  className="shrink-0 rounded-lg border border-current/30 bg-[var(--surface)] px-2 py-0.5 text-[10.5px] font-semibold text-[var(--fg)] transition hover:border-current/60 disabled:cursor-not-allowed"
                >
                  Switch to {affordableAlternative.tier.name}
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Live Interactive Sliders */}
        <div className="grid grid-cols-1 gap-2.5 @[480px]:grid-cols-3">
          {/* Daily Requests */}
          <label className="flex flex-col gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/40 px-2.5 py-2">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="font-medium text-[var(--fg-2)]">
                Daily Requests
              </span>
              <span className="font-mono font-semibold tabular-nums text-[var(--fg)]">
                {formatCompactCount(reqPerDay)}/d
              </span>
            </div>
            <input
              type="range"
              min={1000}
              max={60000}
              step={1000}
              value={reqPerDay}
              disabled={disabled}
              onChange={(e) => setReqPerDay(Number(e.target.value))}
              aria-label="Daily Requests"
              className="nudge-range h-1.5 w-full cursor-pointer disabled:cursor-not-allowed"
            />
          </label>

          {/* Cache Hit % */}
          <label className="flex flex-col gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/40 px-2.5 py-2">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="font-medium text-[var(--fg-2)]">Cache Hit</span>
              <span className="font-mono font-semibold tabular-nums text-[var(--fg)]">
                {cachePct}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={95}
              step={5}
              value={cachePct}
              disabled={disabled}
              onChange={(e) => setCachePct(Number(e.target.value))}
              aria-label="Prompt Cache Hit Percentage"
              className="nudge-range h-1.5 w-full cursor-pointer disabled:cursor-not-allowed"
            />
          </label>

          {/* Hard Budget Breaker */}
          <label className="flex flex-col gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/40 px-2.5 py-2">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="font-medium text-[var(--fg-2)]">
                Budget Breaker
              </span>
              <span className="font-mono font-semibold tabular-nums text-[var(--fg)]">
                {formatUsd(budgetCap)}
              </span>
            </div>
            <input
              type="range"
              min={400}
              max={10000}
              step={200}
              value={budgetCap}
              disabled={disabled}
              onChange={(e) => setBudgetCap(Number(e.target.value))}
              aria-label="Hard Monthly Budget Breaker in USD"
              className="nudge-range h-1.5 w-full cursor-pointer disabled:cursor-not-allowed"
            />
          </label>
        </div>
      </div>
    </ProShell>
  );
}
