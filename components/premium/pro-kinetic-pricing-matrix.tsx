"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  type KeyboardEvent,
} from "react";
import { AnimatePresence, motion, useMotionValue, useSpring } from "motion/react";
import {
  Check,
  ChevronDown,
  Minus,
  Plus,
  Sparkles,
  Users,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type BillingCycle = "monthly" | "annual";
export type PricingCurrency = "USD" | "EUR" | "GBP";
export type PricingTierId = "starter" | "pro" | "scale";

export interface PricingTier {
  id: PricingTierId;
  name: string;
  tagline: string;
  badge?: string;
  highlighted?: boolean;
  /** Base USD monthly price per seat */
  monthlySeatUsd: number;
  ctaLabel: string;
  highlights: string[];
}

export interface ComparisonFeatureRow {
  id: string;
  feature: string;
  starter: string | boolean;
  pro: string | boolean;
  scale: string | boolean;
}

export interface ProKineticPricingMatrixProps {
  title?: string;
  tiers?: PricingTier[];
  comparisonRows?: ComparisonFeatureRow[];
  billing?: BillingCycle;
  defaultBilling?: BillingCycle;
  onBillingChange?: (billing: BillingCycle) => void;
  seats?: number;
  defaultSeats?: number;
  onSeatsChange?: (seats: number) => void;
  currency?: PricingCurrency;
  defaultCurrency?: PricingCurrency;
  onCurrencyChange?: (currency: PricingCurrency) => void;
  selectedTier?: PricingTierId | null;
  defaultSelectedTier?: PricingTierId | null;
  onSelectPlan?: (payload: {
    tierId: PricingTierId;
    billing: BillingCycle;
    seats: number;
    currency: PricingCurrency;
    monthlyTotal: number;
  }) => void;
  comparisonOpen?: boolean;
  defaultComparisonOpen?: boolean;
  onComparisonOpenChange?: (open: boolean) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

export const CURRENCY_CONFIG: Record<
  PricingCurrency,
  { symbol: string; rate: number; label: string }
> = {
  USD: { symbol: "$", rate: 1, label: "USD" },
  EUR: { symbol: "€", rate: 0.92, label: "EUR" },
  GBP: { symbol: "£", rate: 0.79, label: "GBP" },
};

const CURRENCY_ORDER: PricingCurrency[] = ["USD", "EUR", "GBP"];
const SEAT_PRESETS = [1, 5, 15, 50] as const;

export const DEFAULT_PRICING_TIERS: PricingTier[] = [
  {
    id: "starter",
    name: "Starter",
    tagline: "Core primitives for small product squads.",
    monthlySeatUsd: 19,
    ctaLabel: "Choose Starter",
    highlights: [
      "50 interactive motion primitives",
      "Dual-theme WCAG AA tokens",
      "Unlimited preview builds",
      "Community Discord support",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    tagline: "Flagship WebGL, canvas & AI studio components.",
    badge: "Most Popular",
    highlighted: true,
    monthlySeatUsd: 49,
    ctaLabel: "Start Pro Studio",
    highlights: [
      "All 50 flagship Pro components",
      "GLSL shaders & HiDPI physics",
      "Figma token sync & CLI registry",
      "Priority engineering SLA",
    ],
  },
  {
    id: "scale",
    name: "Scale",
    tagline: "Dedicated design systems at enterprise scale.",
    monthlySeatUsd: 99,
    ctaLabel: "Deploy Scale",
    highlights: [
      "Unlimited workspaces & repos",
      "SAML SSO & SCIM provisioning",
      "Custom shader & motion audits",
      "Dedicated solutions architect",
    ],
  },
];

export const DEFAULT_COMPARISON_ROWS: ComparisonFeatureRow[] = [
  {
    id: "components",
    feature: "Flagship Pro Component Suite",
    starter: "Core 20",
    pro: "All 50+",
    scale: "All 50+ & Custom",
  },
  {
    id: "shaders",
    feature: "WebGL Shaders & Canvas Physics",
    starter: false,
    pro: true,
    scale: true,
  },
  {
    id: "seats",
    feature: "Team Seat Capacity",
    starter: "Up to 10",
    pro: "Up to 50",
    scale: "Unlimited",
  },
  {
    id: "tokens",
    feature: "Automated Theme & WCAG Audit",
    starter: true,
    pro: true,
    scale: true,
  },
  {
    id: "cli",
    feature: "Private Registry CLI Push",
    starter: false,
    pro: true,
    scale: true,
  },
  {
    id: "sso",
    feature: "SAML SSO & Audit Logs",
    starter: false,
    pro: false,
    scale: true,
  },
  {
    id: "sla",
    feature: "Response SLA",
    starter: "48 hrs",
    pro: "4 hrs",
    scale: "1 hr · 99.99%",
  },
];

/**
 * Smooth 60fps spring-interpolated integer counter updating DOM text directly
 * so seat slider scrubbing triggers zero excess React re-renders.
 */
function KineticNumber({
  value,
  prefix = "",
  suffix = "",
  className = "",
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const { reduced } = useProMotion();
  const spanRef = useRef<HTMLSpanElement | null>(null);
  const mv = useMotionValue(value);
  const springVal = useSpring(mv, {
    stiffness: 340,
    damping: 30,
    mass: 0.7,
  });

  useEffect(() => {
    const format = (n: number) =>
      `${prefix}${Math.round(n).toLocaleString("en-US")}${suffix}`;

    if (reduced) {
      mv.jump(value);
      springVal.jump(value);
      if (spanRef.current) spanRef.current.textContent = format(value);
      return;
    }

    mv.set(value);
    if (spanRef.current) {
      spanRef.current.textContent = format(springVal.get());
    }
    const unsubscribe = springVal.on("change", (latest) => {
      if (spanRef.current) {
        spanRef.current.textContent = format(latest);
      }
    });
    return unsubscribe;
  }, [mv, prefix, reduced, springVal, suffix, value]);

  return (
    <span ref={spanRef} className={`tabular-nums ${className}`}>
      {`${prefix}${Math.round(value).toLocaleString("en-US")}${suffix}`}
    </span>
  );
}

function renderComparisonCell(val: string | boolean) {
  if (typeof val === "boolean") {
    return val ? (
      <span
        aria-label="Included"
        className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]"
      >
        <Check size={10} strokeWidth={2.5} aria-hidden="true" />
      </span>
    ) : (
      <span aria-label="Not included" className="text-[var(--muted-2)]">
        —
      </span>
    );
  }
  return (
    <span className="font-mono text-[10px] font-medium text-[var(--fg-2)]">
      {val}
    </span>
  );
}

export function ProKineticPricingMatrix({
  title = "Transparent seat-based pricing",
  tiers = DEFAULT_PRICING_TIERS,
  comparisonRows = DEFAULT_COMPARISON_ROWS,
  billing,
  defaultBilling = "annual",
  onBillingChange,
  seats,
  defaultSeats = 8,
  onSeatsChange,
  currency,
  defaultCurrency = "USD",
  onCurrencyChange,
  selectedTier,
  defaultSelectedTier = null,
  onSelectPlan,
  comparisonOpen,
  defaultComparisonOpen = false,
  onComparisonOpenChange,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProKineticPricingMatrixProps) {
  const uid = useId();
  const { spring, fluid, snappy, reduced } = useProMotion();

  const [activeBilling, setActiveBilling] = useControllable<BillingCycle>(
    billing,
    defaultBilling,
    onBillingChange,
  );
  const [rawSeats, setSeatCount] = useControllable<number>(
    seats,
    Math.max(1, Math.min(50, defaultSeats)),
    onSeatsChange,
  );
  const [activeCurrency, setActiveCurrency] = useControllable<PricingCurrency>(
    currency,
    defaultCurrency,
    onCurrencyChange,
  );
  const [chosenTier, setChosenTier] = useControllable<PricingTierId | null>(
    selectedTier,
    defaultSelectedTier,
  );
  const [isCompareOpen, setIsCompareOpen] = useControllable<boolean>(
    comparisonOpen,
    defaultComparisonOpen,
    onComparisonOpenChange,
  );

  const clampedSeats = Math.max(1, Math.min(50, Math.round(rawSeats)));
  const currencyInfo = CURRENCY_CONFIG[activeCurrency];
  const discountFactor = activeBilling === "annual" ? 0.8 : 1;

  const computeTierPrices = useCallback(
    (tier: PricingTier) => {
      const fullSeatPrice = Math.round(tier.monthlySeatUsd * currencyInfo.rate);
      const effectiveSeatPrice = Math.round(
        tier.monthlySeatUsd * currencyInfo.rate * discountFactor,
      );
      const monthlyTotal = effectiveSeatPrice * clampedSeats;
      const annualSavings =
        activeBilling === "annual"
          ? Math.max(0, (fullSeatPrice - effectiveSeatPrice) * clampedSeats * 12)
          : 0;
      return {
        fullSeatPrice,
        effectiveSeatPrice,
        monthlyTotal,
        annualSavings,
      };
    },
    [activeBilling, clampedSeats, currencyInfo.rate, discountFactor],
  );

  const seatFillPct = useMemo(
    () => ((clampedSeats - 1) / 49) * 100,
    [clampedSeats],
  );

  const handleCurrencyKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (disabled) return;
      const idx = CURRENCY_ORDER.indexOf(activeCurrency);
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setActiveCurrency(CURRENCY_ORDER[(idx + 1) % CURRENCY_ORDER.length]);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setActiveCurrency(
          CURRENCY_ORDER[(idx - 1 + CURRENCY_ORDER.length) % CURRENCY_ORDER.length],
        );
      }
    },
    [activeCurrency, disabled, setActiveCurrency],
  );

  if (state !== "ready" || tiers.length === 0) {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state === "ready" ? "empty" : state}
          title={
            state === "loading"
              ? "Calculating localized pricing tiers…"
              : state === "error"
                ? "Pricing catalog unavailable"
                : "No pricing tiers configured"
          }
          detail={
            state === "error"
              ? "Unable to fetch currency conversion rates and plan rules."
              : state === "empty"
                ? "Supply at least one tier to display the pricing studio."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  return (
    <ProShell
      className={`@container flex h-full min-h-[340px] max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      {/* Top Studio Controls: Title + Billing Toggle + Currency Switcher */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-[var(--border)] bg-[var(--surface-2)]/75 px-3 py-2.5 @[580px]:px-5 @[580px]:py-3">
        <div className="min-w-0">
          <h3 className="truncate text-[13px] font-semibold tracking-tight text-[var(--fg)] @[580px]:text-[15px]">
            {title}
          </h3>
          <p className="truncate text-[10.5px] text-[var(--muted)]">
            Slide team seats & toggle billing cadence for live totals
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Monthly / Annual (-20%) Spring Pill */}
          <div
            role="radiogroup"
            aria-label="Billing cadence"
            className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5"
          >
            {(["monthly", "annual"] as const).map((cycle) => {
              const selected = activeBilling === cycle;
              return (
                <button
                  key={cycle}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={disabled}
                  onClick={() => setActiveBilling(cycle)}
                  className={`relative inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-medium transition-colors @[580px]:px-3 @[580px]:text-[11px] ${
                    selected
                      ? "text-[var(--fg)]"
                      : "text-[var(--muted)] hover:text-[var(--fg-2)]"
                  } disabled:cursor-not-allowed`}
                >
                  {selected && (
                    <motion.span
                      layoutId={`${uid}-billing-pill`}
                      transition={spring}
                      className="absolute inset-0 rounded-full border border-[var(--border-hi)] bg-[var(--surface-3)] shadow-xs"
                    />
                  )}
                  <span className="relative z-10 capitalize">{cycle}</span>
                  {cycle === "annual" && (
                    <span className="relative z-10 rounded-full bg-[var(--accent)] px-1.5 py-0.2 font-mono text-[9px] font-bold text-[var(--accent-fg)]">
                      -20%
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* USD / EUR / GBP Currency Switcher */}
          <div
            role="radiogroup"
            aria-label="Display currency"
            onKeyDown={handleCurrencyKeyDown}
            className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5"
          >
            {CURRENCY_ORDER.map((curr) => {
              const selected = activeCurrency === curr;
              return (
                <button
                  key={curr}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={disabled}
                  onClick={() => setActiveCurrency(curr)}
                  className={`relative rounded-full px-2 py-1 font-mono text-[10px] font-semibold transition-colors ${
                    selected
                      ? "text-[var(--fg)]"
                      : "text-[var(--muted)] hover:text-[var(--fg-2)]"
                  } disabled:cursor-not-allowed`}
                >
                  {selected && (
                    <motion.span
                      layoutId={`${uid}-currency-pill`}
                      transition={spring}
                      className="absolute inset-0 rounded-full border border-[var(--border-hi)] bg-[var(--surface-3)]"
                    />
                  )}
                  <span className="relative z-10">{curr}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Scrollable Pricing Studio Body */}
      <div className="min-h-0 flex-1 overflow-y-auto p-3 @[580px]:p-5">
        {/* Interactive Team Seats Slider Bar */}
        <section
          aria-label="Team seat calculator"
          className="mb-3.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/65 p-3 @[580px]:mb-4 @[580px]:p-3.5"
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor={`${uid}-seat-slider`}
              className="inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--fg)]"
            >
              <Users size={13} className="text-[var(--accent)]" aria-hidden="true" />
              <span>Team Seats</span>
            </label>

            <div className="flex items-center gap-1.5">
              {/* Quick Seat Presets */}
              <div className="hidden items-center gap-1 @[460px]:flex">
                {SEAT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    disabled={disabled}
                    onClick={() => setSeatCount(preset)}
                    className={`rounded-md border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold tabular-nums transition ${
                      clampedSeats === preset
                        ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                        : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--fg)]"
                    } disabled:cursor-not-allowed`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hi)] bg-[var(--surface)] px-1 py-0.5">
                <button
                  type="button"
                  disabled={disabled || clampedSeats <= 1}
                  aria-label="Remove one seat"
                  onClick={() => setSeatCount(Math.max(1, clampedSeats - 1))}
                  className="flex h-5 w-5 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--fg)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Minus size={10} aria-hidden="true" />
                </button>
                <span className="min-w-[54px] text-center font-mono text-[11px] font-semibold tabular-nums text-[var(--fg)]">
                  {clampedSeats} {clampedSeats === 1 ? "seat" : "seats"}
                </span>
                <button
                  type="button"
                  disabled={disabled || clampedSeats >= 50}
                  aria-label="Add one seat"
                  onClick={() => setSeatCount(Math.min(50, clampedSeats + 1))}
                  className="flex h-5 w-5 items-center justify-center rounded-full text-[var(--muted)] transition hover:bg-[var(--surface-2)] hover:text-[var(--fg)] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Plus size={10} aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Custom Precision Range Track */}
          <div className="relative flex h-6 items-center">
            <div className="pointer-events-none relative h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
              <div
                className="h-full rounded-full bg-[var(--accent)]"
                style={{ width: `${seatFillPct}%` }}
              />
            </div>
            <input
              id={`${uid}-seat-slider`}
              type="range"
              min={1}
              max={50}
              step={1}
              disabled={disabled}
              value={clampedSeats}
              aria-valuemin={1}
              aria-valuemax={50}
              aria-valuenow={clampedSeats}
              aria-valuetext={`${clampedSeats} team seats`}
              onChange={(e) => setSeatCount(Number(e.target.value))}
              className="nudge-range absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 rounded-full border-2 border-[var(--accent)] bg-[var(--surface)] shadow-sm transition-transform"
              style={{ left: `${seatFillPct}%` }}
            />
          </div>

          <div className="flex items-center justify-between font-mono text-[9.5px] text-[var(--muted)]">
            <span>1 seat</span>
            <span>
              {clampedSeats > 10
                ? "Pro or Scale recommended for 11+ seats"
                : "All tiers eligible"}
            </span>
            <span>50 seats</span>
          </div>
        </section>

        {/* 3-Tier Architectural Pricing Grid */}
        <div className="grid grid-cols-1 gap-2.5 @[640px]:grid-cols-3 @[640px]:gap-3.5">
          {tiers.map((tier) => {
            const prices = computeTierPrices(tier);
            const isSelected = chosenTier === tier.id;
            const isHighlighted = Boolean(tier.highlighted);

            return (
              <article
                key={tier.id}
                className={`relative flex flex-col justify-between rounded-2xl border p-3.5 transition-colors @[580px]:p-4 ${
                  isHighlighted
                    ? "border-[var(--accent)] bg-[var(--surface)] shadow-[0_0_0_1px_var(--accent-soft)]"
                    : "border-[var(--border)] bg-[var(--surface)]/80 hover:border-[var(--border-hi)]"
                }`}
              >
                {/* Top Accent Hairline Glow for Pro Tier */}
                {isHighlighted && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-4 top-0 h-[2px] rounded-full bg-[var(--accent)]"
                  />
                )}

                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-[14px] font-semibold tracking-tight text-[var(--fg)]">
                      {tier.name}
                    </h4>
                    {tier.badge && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[9.5px] font-semibold text-[var(--accent)]">
                        <Sparkles size={9} aria-hidden="true" />
                        {tier.badge}
                      </span>
                    )}
                  </div>

                  <p className="mt-1 text-[11px] leading-snug text-[var(--muted)]">
                    {tier.tagline}
                  </p>

                  {/* Animated Total Monthly Price */}
                  <div className="mt-3.5 border-y border-[var(--border)] py-3">
                    <div className="flex items-baseline gap-1">
                      <KineticNumber
                        value={prices.monthlyTotal}
                        prefix={currencyInfo.symbol}
                        className="font-mono text-[26px] font-semibold leading-none tracking-tight text-[var(--fg)] @[780px]:text-[30px]"
                      />
                      <span className="text-[11px] text-[var(--muted)]">
                        /mo
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 text-[10px]">
                      <span className="font-mono text-[var(--fg-2)]">
                        <KineticNumber
                          value={prices.effectiveSeatPrice}
                          prefix={currencyInfo.symbol}
                        />
                        /seat × {clampedSeats}
                      </span>

                      {activeBilling === "annual" ? (
                        <span className="rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-[var(--accent)]">
                          Save{" "}
                          <KineticNumber
                            value={prices.annualSavings}
                            prefix={currencyInfo.symbol}
                          />
                          /yr
                        </span>
                      ) : (
                        <span className="font-mono text-[9.5px] text-[var(--muted)]">
                          Billed monthly
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Feature Highlights */}
                  <ul className="mt-3 space-y-1.5">
                    {tier.highlights.map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2 text-[11px] text-[var(--fg-2)]"
                      >
                        <Check
                          size={12}
                          aria-hidden="true"
                          className={`mt-0.5 shrink-0 ${
                            isHighlighted
                              ? "text-[var(--accent)]"
                              : "text-[var(--muted)]"
                          }`}
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Tier CTA Button */}
                <motion.button
                  type="button"
                  disabled={disabled}
                  whileHover={disabled ? undefined : { y: -1 }}
                  whileTap={disabled ? undefined : { scale: 0.97 }}
                  transition={snappy}
                  onClick={() => {
                    setChosenTier(tier.id);
                    onSelectPlan?.({
                      tierId: tier.id,
                      billing: activeBilling,
                      seats: clampedSeats,
                      currency: activeCurrency,
                      monthlyTotal: prices.monthlyTotal,
                    });
                  }}
                  className={`mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[11.5px] font-semibold transition disabled:cursor-not-allowed ${
                    isSelected
                      ? "border border-emerald-500/40 bg-emerald-500/15 text-emerald-500"
                      : isHighlighted
                        ? "bg-[var(--accent)] text-[var(--accent-fg)] hover:brightness-110"
                        : "border border-[var(--border-hi)] bg-[var(--surface-2)] text-[var(--fg)] hover:bg-[var(--surface-3)]"
                  }`}
                >
                  {isSelected ? (
                    <>
                      <Check size={12} aria-hidden="true" />
                      <span>Selected · {tier.name}</span>
                    </>
                  ) : (
                    <span>{tier.ctaLabel}</span>
                  )}
                </motion.button>
              </article>
            );
          })}
        </div>

        {/* Expandable Feature Comparison Toggle */}
        {comparisonRows.length > 0 && (
          <div className="mt-4">
            <button
              type="button"
              disabled={disabled}
              aria-expanded={isCompareOpen}
              aria-controls={`${uid}-compare-table`}
              onClick={() => setIsCompareOpen((prev) => !prev)}
              className="flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/70 px-3.5 py-2 text-[11.5px] font-semibold text-[var(--fg)] transition hover:border-[var(--border-hi)] disabled:cursor-not-allowed"
            >
              <span>
                {isCompareOpen
                  ? "Hide feature comparison"
                  : `Compare all ${comparisonRows.length} plan capabilities`}
              </span>
              <ChevronDown
                size={14}
                aria-hidden="true"
                className={`text-[var(--muted)] transition-transform duration-200 ${
                  isCompareOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            <AnimatePresence initial={false}>
              {isCompareOpen && (
                <motion.div
                  id={`${uid}-compare-table`}
                  initial={
                    reduced ? { opacity: 1 } : { opacity: 0, height: 0 }
                  }
                  animate={{ opacity: 1, height: "auto" }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
                  transition={fluid}
                  className="overflow-hidden"
                >
                  <div className="mt-2 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--surface)]">
                    <table className="w-full min-w-[340px] border-collapse text-left">
                      <thead>
                        <tr className="border-b border-[var(--border)] bg-[var(--surface-2)]/70 text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                          <th className="px-3 py-2">Capability</th>
                          <th className="px-2.5 py-2 text-center">Starter</th>
                          <th className="px-2.5 py-2 text-center text-[var(--accent)]">
                            Pro
                          </th>
                          <th className="px-2.5 py-2 text-center">Scale</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border)] text-[11px]">
                        {comparisonRows.map((row) => (
                          <tr
                            key={row.id}
                            className="transition-colors hover:bg-[var(--surface-2)]/40"
                          >
                            <td className="px-3 py-2 font-medium text-[var(--fg)]">
                              {row.feature}
                            </td>
                            <td className="px-2.5 py-2 text-center">
                              {renderComparisonCell(row.starter)}
                            </td>
                            <td className="bg-[var(--accent-soft)]/25 px-2.5 py-2 text-center">
                              {renderComparisonCell(row.pro)}
                            </td>
                            <td className="px-2.5 py-2 text-center">
                              {renderComparisonCell(row.scale)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    </ProShell>
  );
}

export default ProKineticPricingMatrix;
