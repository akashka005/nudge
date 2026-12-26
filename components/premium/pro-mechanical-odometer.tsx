"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  DollarSign,
  Gauge,
  Radio,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  Zap,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useInViewActive,
  useProMotion,
} from "./_shared/motion";

export type OdometerFormatId = "revenue" | "latency" | "uptime";

export interface OdometerFormatSpec {
  id: OdometerFormatId;
  label: string;
  metricName: string;
  prefix: string;
  suffix: string;
  decimals: number;
  grouping: boolean;
  defaultValue: number;
  min: number;
  max: number;
  /** Applied when user clicks +142 */
  plusStep: number;
  /** Applied when user clicks -37 */
  minusStep: number;
  /** Applied when user clicks Spike */
  spikeStep: number;
  /** Deterministic live-feed step sequence */
  liveSteps: readonly number[];
  lowerIsBetter?: boolean;
}

export interface ProMechanicalOdometerProps {
  title?: string;
  format?: OdometerFormatId;
  defaultFormat?: OdometerFormatId;
  onFormatChange?: (format: OdometerFormatId) => void;
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number, format: OdometerFormatId) => void;
  liveFeed?: boolean;
  defaultLiveFeed?: boolean;
  onLiveFeedChange?: (active: boolean) => void;
  /** Live feed interval in milliseconds */
  liveIntervalMs?: number;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

export const ODOMETER_FORMATS: Record<OdometerFormatId, OdometerFormatSpec> = {
  revenue: {
    id: "revenue",
    label: "Revenue $",
    metricName: "Monthly Recurring Volume",
    prefix: "$",
    suffix: "",
    decimals: 2,
    grouping: true,
    defaultValue: 128492.4,
    min: 0,
    max: 9999999.99,
    plusStep: 142,
    minusStep: -37,
    spikeStep: 4850.65,
    liveSteps: [64.2, 128.5, -19.4, 215.8, 84.1, -42.0, 312.6, 51.3],
  },
  latency: {
    id: "latency",
    label: "Latency ms",
    metricName: "Global Edge P99 Response",
    prefix: "",
    suffix: " ms",
    decimals: 1,
    grouping: false,
    defaultValue: 184.2,
    min: 1.0,
    max: 9999.9,
    plusStep: 142,
    minusStep: -37,
    spikeStep: 318.4,
    liveSteps: [-8.4, 14.2, -11.6, 22.8, -16.5, 9.3, -12.1, 18.7],
    lowerIsBetter: true,
  },
  uptime: {
    id: "uptime",
    label: "Uptime %",
    metricName: "Multi-Region Availability",
    prefix: "",
    suffix: "%",
    decimals: 3,
    grouping: false,
    defaultValue: 99.842,
    min: 80.0,
    max: 99.999,
    plusStep: 0.142,
    minusStep: -0.037,
    spikeStep: -1.248,
    liveSteps: [0.012, -0.008, 0.019, -0.005, 0.015, -0.011, 0.007, -0.004],
  },
};

const FORMAT_ORDER: OdometerFormatId[] = ["revenue", "latency", "uptime"];
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const REEL_CELL_EM = 1.24;

interface OdometerToken {
  key: string;
  kind: "digit" | "sep" | "sign";
  char: string;
  digit?: number;
  isFraction?: boolean;
}

/**
 * Formats a number into place-value-keyed tokens so existing digit reels remain
 * mounted and roll smoothly even when crossing powers of ten (e.g. 999 -> 1,000).
 */
function tokenizeOdometerValue(
  rawVal: number,
  spec: OdometerFormatSpec,
): OdometerToken[] {
  const clamped = Math.max(spec.min, Math.min(spec.max, rawVal));
  const fixed = Math.abs(clamped).toFixed(spec.decimals);
  const [intPart, fracPart] = fixed.split(".");
  const tokens: OdometerToken[] = [];

  if (clamped < 0) {
    tokens.push({ key: "sign-neg", kind: "sign", char: "-" });
  }

  const intLen = intPart.length;
  for (let i = 0; i < intLen; i++) {
    const placeFromRight = intLen - 1 - i;
    const ch = intPart[i];
    tokens.push({
      key: `int-${placeFromRight}`,
      kind: "digit",
      char: ch,
      digit: Number(ch),
      isFraction: false,
    });
    if (spec.grouping && placeFromRight > 0 && placeFromRight % 3 === 0) {
      tokens.push({
        key: `comma-${placeFromRight}`,
        kind: "sep",
        char: ",",
      });
    }
  }

  if (fracPart && fracPart.length > 0) {
    tokens.push({ key: "decimal-pt", kind: "sep", char: "." });
    for (let j = 0; j < fracPart.length; j++) {
      const ch = fracPart[j];
      tokens.push({
        key: `frac-${j}`,
        kind: "digit",
        char: ch,
        digit: Number(ch),
        isFraction: true,
      });
    }
  }

  return tokens;
}

function formatReadableValue(val: number, spec: OdometerFormatSpec): string {
  const clamped = Math.max(spec.min, Math.min(spec.max, val));
  const formatted = clamped.toLocaleString("en-US", {
    minimumFractionDigits: spec.decimals,
    maximumFractionDigits: spec.decimals,
    useGrouping: spec.grouping,
  });
  return `${spec.prefix}${formatted}${spec.suffix}`;
}

function formatDeltaText(delta: number, spec: OdometerFormatSpec): string {
  const sign = delta >= 0 ? "+" : "-";
  const absFormatted = Math.abs(delta).toLocaleString("en-US", {
    minimumFractionDigits: spec.decimals,
    maximumFractionDigits: spec.decimals,
    useGrouping: spec.grouping,
  });
  return `${sign}${spec.prefix}${absFormatted}${spec.suffix}`;
}

function DigitDrumReel({
  digit,
  isFraction,
  reduced,
}: {
  digit: number;
  isFraction: boolean;
  reduced: boolean;
}) {
  return (
    <motion.div
      layout="position"
      initial={reduced ? false : { opacity: 0, scaleY: 0.72 }}
      animate={{ opacity: 1, scaleY: 1 }}
      exit={reduced ? undefined : { opacity: 0, scaleY: 0.72 }}
      transition={
        reduced
          ? { duration: 0.01 }
          : { type: "spring", stiffness: 380, damping: 32, mass: 0.8 }
      }
      className={`relative inline-flex w-[0.94em] justify-center overflow-hidden rounded-[0.22em] border ${
        isFraction
          ? "border-[var(--border)] bg-[var(--surface-2)]/70 text-[var(--fg-2)]"
          : "border-[var(--border-hi)] bg-[var(--surface-2)] text-[var(--fg)] shadow-xs"
      }`}
      style={{ height: `${REEL_CELL_EM}em`, lineHeight: `${REEL_CELL_EM}em` }}
    >
      {/* Mechanical drum top/bottom cylindrical shading */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-10 h-[26%] bg-gradient-to-b from-[var(--surface-2)]/90 to-transparent"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[26%] bg-gradient-to-t from-[var(--surface-2)]/90 to-transparent"
      />
      {/* Subtle horizontal split detent */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-1/2 z-10 h-[1px] bg-[var(--border)] opacity-55"
      />

      {/* Vertical 0-9 Spring Reel Column */}
      <motion.div
        animate={{ y: `-${digit * REEL_CELL_EM}em` }}
        transition={
          reduced
            ? { duration: 0.01 }
            : {
                type: "spring",
                stiffness: 290,
                damping: 26,
                mass: 0.9,
              }
        }
        className="flex flex-col items-center will-change-transform"
      >
        {DIGITS.map((d) => (
          <span
            key={d}
            className="block select-none text-center tabular-nums"
            style={{
              height: `${REEL_CELL_EM}em`,
              lineHeight: `${REEL_CELL_EM}em`,
            }}
          >
            {d}
          </span>
        ))}
      </motion.div>
    </motion.div>
  );
}

export function ProMechanicalOdometer({
  title = "Mechanical Rolling Odometer",
  format,
  defaultFormat = "revenue",
  onFormatChange,
  value,
  defaultValue,
  onValueChange,
  liveFeed,
  defaultLiveFeed = false,
  onLiveFeedChange,
  liveIntervalMs = 1550,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProMechanicalOdometerProps) {
  const uid = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const inView = useInViewActive(rootRef);
  const { spring, snappy, reduced } = useProMotion();

  const [activeFormat, setActiveFormat] = useControllable<OdometerFormatId>(
    format,
    defaultFormat,
    onFormatChange,
  );
  const [isLive, setIsLive] = useControllable<boolean>(
    liveFeed,
    defaultLiveFeed,
    onLiveFeedChange,
  );

  const spec = ODOMETER_FORMATS[activeFormat];

  const [valuesByFormat, setValuesByFormat] = useState<
    Record<OdometerFormatId, number>
  >(() => ({
    revenue:
      defaultFormat === "revenue" && defaultValue !== undefined
        ? defaultValue
        : ODOMETER_FORMATS.revenue.defaultValue,
    latency:
      defaultFormat === "latency" && defaultValue !== undefined
        ? defaultValue
        : ODOMETER_FORMATS.latency.defaultValue,
    uptime:
      defaultFormat === "uptime" && defaultValue !== undefined
        ? defaultValue
        : ODOMETER_FORMATS.uptime.defaultValue,
  }));

  const [lastDelta, setLastDelta] = useState<number>(0);
  const [tickCount, setTickCount] = useState<number>(0);

  const liveStepIdxRef = useRef<number>(0);
  const isControlledValue = value !== undefined;
  const currentValue = isControlledValue ? value : valuesByFormat[activeFormat];

  const currentValueRef = useRef<number>(currentValue);
  useEffect(() => {
    currentValueRef.current = currentValue;
  }, [currentValue]);

  const applyDelta = useCallback(
    (delta: number) => {
      if (disabled) return;
      const prev = currentValueRef.current;
      const next = Math.max(
        spec.min,
        Math.min(spec.max, Number((prev + delta).toFixed(spec.decimals))),
      );
      const actualDelta = Number((next - prev).toFixed(spec.decimals));
      if (!isControlledValue) {
        setValuesByFormat((map) => ({ ...map, [activeFormat]: next }));
      }
      setLastDelta(actualDelta);
      setTickCount((c) => c + 1);
      onValueChange?.(next, activeFormat);
    },
    [activeFormat, disabled, isControlledValue, onValueChange, spec],
  );

  const handleSpike = useCallback(() => {
    if (disabled) return;
    // For uptime, bounce back up if already low so Spike is always dramatic
    if (activeFormat === "uptime" && currentValueRef.current < 98.9) {
      applyDelta(0.964);
      return;
    }
    applyDelta(spec.spikeStep);
  }, [activeFormat, applyDelta, disabled, spec.spikeStep]);

  const handleSwitchFormat = useCallback(
    (nextFmt: OdometerFormatId) => {
      if (disabled || nextFmt === activeFormat) return;
      setActiveFormat(nextFmt);
      setLastDelta(0);
    },
    [activeFormat, disabled, setActiveFormat],
  );

  // Live Feed auto-tick interval (pauses automatically when scrolled out of view)
  useEffect(() => {
    if (state !== "ready" || disabled || !isLive || !inView) return;
    const interval = Math.max(600, liveIntervalMs);
    const id = window.setInterval(() => {
      const steps = ODOMETER_FORMATS[activeFormat].liveSteps;
      const step = steps[liveStepIdxRef.current % steps.length];
      liveStepIdxRef.current += 1;
      applyDelta(step);
    }, interval);
    return () => window.clearInterval(id);
  }, [activeFormat, applyDelta, disabled, inView, isLive, liveIntervalMs, state]);

  const tokens = useMemo(
    () => tokenizeOdometerValue(currentValue, spec),
    [currentValue, spec],
  );
  const readableValue = useMemo(
    () => formatReadableValue(currentValue, spec),
    [currentValue, spec],
  );

  if (state !== "ready") {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Calibrating mechanical digit reels…"
              : state === "error"
                ? "Odometer telemetry disconnected"
                : "No counter channels configured"
          }
          detail={
            state === "error"
              ? "Unable to sync live ticker feed with odometer drums."
              : state === "empty"
                ? "Provide an initial value or metric format to display."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const isPositiveSentiment = spec.lowerIsBetter
    ? lastDelta <= 0
    : lastDelta >= 0;

  return (
    <ProShell
      className={`@container flex h-full min-h-[340px] max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      <div ref={rootRef} className="flex h-full min-h-0 flex-1 flex-col">
        {/* Top Format Switcher Header */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/80 px-3 py-2 @[580px]:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--accent-soft)] text-[var(--accent)]">
              <Gauge size={11} aria-hidden="true" />
            </span>
            <h3 className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)] @[580px]:text-[13px]">
              {title}
            </h3>
          </div>

          {/* Revenue $ / Latency ms / Uptime % Switcher */}
          <div
            role="radiogroup"
            aria-label="Odometer metric format"
            className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5"
          >
            {FORMAT_ORDER.map((fmtId) => {
              const fmt = ODOMETER_FORMATS[fmtId];
              const selected = activeFormat === fmtId;
              return (
                <button
                  key={fmtId}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={disabled}
                  onClick={() => handleSwitchFormat(fmtId)}
                  className={`relative inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors @[540px]:px-2.5 ${
                    selected
                      ? "text-[var(--fg)]"
                      : "text-[var(--muted)] hover:text-[var(--fg-2)]"
                  } disabled:cursor-not-allowed`}
                >
                  {selected && (
                    <motion.span
                      layoutId={`${uid}-odo-format`}
                      transition={spring}
                      className="absolute inset-0 rounded-full border border-[var(--border-hi)] bg-[var(--surface-3)]"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1">
                    {fmtId === "revenue" ? (
                      <DollarSign size={9.5} aria-hidden="true" />
                    ) : fmtId === "latency" ? (
                      <Activity size={9.5} aria-hidden="true" />
                    ) : (
                      <ShieldCheck size={9.5} aria-hidden="true" />
                    )}
                    <span>{fmt.label}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </header>

        {/* Precision Mechanical Drum Stage */}
        <div
          className="dot-grid-bg relative flex min-h-[175px] flex-1 flex-col items-center justify-center gap-3 overflow-hidden bg-[var(--canvas)]/55 px-3 py-5 @[580px]:px-6"
          style={{
            backgroundImage:
              "radial-gradient(circle at 50% 42%, var(--accent-soft), transparent 64%)",
          }}
        >
          {/* Metric Descriptor + Live Delta Badge */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
              {spec.metricName}
            </span>

            {lastDelta !== 0 && (
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-semibold tabular-nums ${
                  isPositiveSentiment
                    ? "border-emerald-500/35 bg-emerald-500/12 text-[var(--fg)]"
                    : "border-amber-500/40 bg-amber-500/15 text-[var(--fg)]"
                }`}
              >
                {lastDelta > 0 ? (
                  <TrendingUp
                    size={10}
                    aria-hidden="true"
                    className={
                      isPositiveSentiment
                        ? "text-emerald-500"
                        : "text-amber-500"
                    }
                  />
                ) : (
                  <TrendingDown
                    size={10}
                    aria-hidden="true"
                    className={
                      isPositiveSentiment
                        ? "text-emerald-500"
                        : "text-amber-500"
                    }
                  />
                )}
                <span>{formatDeltaText(lastDelta, spec)}</span>
              </span>
            )}
          </div>

          {/* Anodized Odometer Housing */}
          <div
            role="status"
            aria-live="polite"
            aria-label={`${spec.metricName}: ${readableValue}`}
            className="relative max-w-full overflow-x-auto rounded-2xl border border-[var(--border-hi)] bg-[var(--surface)] px-3.5 py-4 shadow-md @[540px]:px-6 @[540px]:py-5"
          >
            {/* Top precision hairline */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-6 top-0 h-[2px] rounded-full bg-[var(--accent)] opacity-80"
            />

            <div
              aria-hidden="true"
              className="inline-flex items-center justify-center gap-[0.14em] font-mono text-[26px] font-bold tracking-tight tabular-nums @[440px]:text-[34px] @[640px]:text-[44px] @[900px]:text-[54px]"
            >
              {spec.prefix && (
                <span className="mr-[0.06em] select-none text-[0.72em] font-semibold text-[var(--accent)]">
                  {spec.prefix}
                </span>
              )}

              <AnimatePresence initial={false} mode="popLayout">
                {tokens.map((tok) => {
                  if (tok.kind === "digit" && tok.digit !== undefined) {
                    return (
                      <DigitDrumReel
                        key={tok.key}
                        digit={tok.digit}
                        isFraction={Boolean(tok.isFraction)}
                        reduced={reduced}
                      />
                    );
                  }
                  return (
                    <motion.span
                      key={tok.key}
                      layout="position"
                      className="inline-flex select-none items-end px-[0.02em] font-bold text-[var(--muted)]"
                    >
                      {tok.char}
                    </motion.span>
                  );
                })}
              </AnimatePresence>

              {spec.suffix && (
                <span className="ml-[0.14em] select-none text-[0.46em] font-semibold uppercase tracking-wide text-[var(--muted)]">
                  {spec.suffix.trim()}
                </span>
              )}
            </div>
          </div>

          {/* Sub-status Telemetry */}
          <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-[9.5px] text-[var(--muted)]">
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${
                  isLive && inView && !disabled
                    ? "bg-emerald-500"
                    : "bg-[var(--muted-2)]"
                }`}
              />
              {isLive
                ? inView
                  ? "Live Feed · Streaming"
                  : "Live Feed · Paused offscreen"
                : "Manual detent mode"}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{tickCount} reel transitions</span>
          </div>
        </div>

        {/* Bottom Tactile Trigger Dock (+142, -37, Spike, Live Feed) */}
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-2)]/85 px-3 py-2.5 @[580px]:px-4">
          <div
            role="group"
            aria-label="Odometer step triggers"
            className="flex flex-wrap items-center gap-1.5"
          >
            <motion.button
              type="button"
              disabled={disabled}
              whileTap={disabled || reduced ? undefined : { scale: 0.94 }}
              transition={snappy}
              aria-label={`Increment by ${formatDeltaText(spec.plusStep, spec)}`}
              onClick={() => applyDelta(spec.plusStep)}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hi)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[var(--fg)] transition hover:border-[var(--accent)] disabled:cursor-not-allowed"
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-emerald-500"
              />
              <span>+142</span>
            </motion.button>

            <motion.button
              type="button"
              disabled={disabled}
              whileTap={disabled || reduced ? undefined : { scale: 0.94 }}
              transition={snappy}
              aria-label={`Decrement by ${formatDeltaText(spec.minusStep, spec)}`}
              onClick={() => applyDelta(spec.minusStep)}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-hi)] bg-[var(--surface)] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[var(--fg)] transition hover:border-[var(--accent)] disabled:cursor-not-allowed"
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-amber-500"
              />
              <span>-37</span>
            </motion.button>

            <motion.button
              type="button"
              disabled={disabled}
              whileTap={disabled || reduced ? undefined : { scale: 0.94 }}
              transition={snappy}
              aria-label="Trigger dramatic multi-reel spike"
              onClick={handleSpike}
              className="inline-flex items-center gap-1 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-[11px] font-semibold text-[var(--accent-fg)] transition hover:brightness-110 disabled:cursor-not-allowed"
            >
              <Zap size={11} aria-hidden="true" />
              <span>Spike</span>
            </motion.button>
          </div>

          {/* Live Feed Auto-Tick Toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={isLive}
            disabled={disabled}
            onClick={() => setIsLive((prev) => !prev)}
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10.5px] font-semibold transition ${
              isLive
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--fg)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-2)] hover:border-[var(--border-hi)]"
            } disabled:cursor-not-allowed`}
          >
            <Radio
              size={11}
              aria-hidden="true"
              className={isLive ? "text-[var(--accent)]" : "text-[var(--muted)]"}
            />
            <span>Live Feed</span>
            <span
              aria-hidden="true"
              className={`relative inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
                isLive ? "bg-[var(--accent)]" : "bg-[var(--surface-3)]"
              }`}
            >
              <motion.span
                layout
                transition={spring}
                className={`h-3 w-3 rounded-full bg-[var(--surface)] shadow-xs ${
                  isLive ? "ml-auto" : "mr-auto"
                }`}
              />
            </span>
          </button>
        </footer>
      </div>
    </ProShell>
  );
}

export default ProMechanicalOdometer;
