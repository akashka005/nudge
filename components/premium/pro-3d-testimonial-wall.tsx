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
import { AnimatePresence, motion } from "motion/react";
import {
  Box,
  ChevronLeft,
  ChevronRight,
  Layers,
  Pause,
  Play,
  Quote,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useInViewActive,
  useProMotion,
} from "./_shared/motion";

export type TestimonialViewMode = "3d" | "flat";

export interface TestimonialItem {
  id: string;
  author: string;
  handle: string;
  role: string;
  company: string;
  initials: string;
  quote: string;
  metric: string;
  rating: number;
  featured?: boolean;
}

export interface Pro3DTestimonialWallProps {
  title?: string;
  subtitle?: string;
  testimonials?: TestimonialItem[];
  viewMode?: TestimonialViewMode;
  defaultViewMode?: TestimonialViewMode;
  onViewModeChange?: (mode: TestimonialViewMode) => void;
  paused?: boolean;
  defaultPaused?: boolean;
  onPausedChange?: (paused: boolean) => void;
  selectedId?: string | null;
  defaultSelectedId?: string | null;
  onSelectTestimonial?: (item: TestimonialItem | null) => void;
  /** Base speed in pixels per second */
  speed?: number;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

export const DEFAULT_TESTIMONIALS: TestimonialItem[] = [
  {
    id: "t-maya",
    author: "Maya Lin",
    handle: "@mayalin_ui",
    role: "Staff Design Engineer",
    company: "Linearity Labs",
    initials: "ML",
    quote:
      "Swapping our bespoke motion primitives for Nudge Pro cut interaction engineering time in half while raising frame pacing to a locked 120fps.",
    metric: "-54% build time",
    rating: 5,
    featured: true,
  },
  {
    id: "t-devon",
    author: "Devon Brooks",
    handle: "@devonb",
    role: "VP of Frontend",
    company: "Northstar Cloud",
    initials: "DB",
    quote:
      "Every single component respects prefers-reduced-motion, keyboard focus, and light/dark tokens out of the box. Zero cleanup required.",
    metric: "100 WCAG AA",
    rating: 5,
  },
  {
    id: "t-priya",
    author: "Priya Nair",
    handle: "@priyanair",
    role: "Principal Architect",
    company: "Kestrel Systems",
    initials: "PN",
    quote:
      "The interruptible springs feel genuinely physical. Even mid-gesture cancellations hold velocity with zero visual snapping.",
    metric: "120fps locked",
    rating: 5,
  },
  {
    id: "t-soren",
    author: "Soren Lindholm",
    handle: "@soren_design",
    role: "Head of Design Systems",
    company: "Vektor Studio",
    initials: "SL",
    quote:
      "Our marketing and product surfaces finally share one visual language. Light theme contrast is just as razor-sharp as dark mode.",
    metric: "+38% signups",
    rating: 5,
    featured: true,
  },
  {
    id: "t-camille",
    author: "Camille Laurent",
    handle: "@camille_eng",
    role: "Lead Product Engineer",
    company: "PulseGrid",
    initials: "CL",
    quote:
      "Dropping in the telemetry and sandbox suites turned a three-week roadmap milestone into an afternoon pull request.",
    metric: "3 wks -> 4 hrs",
    rating: 5,
  },
  {
    id: "t-kenji",
    author: "Kenji Takahashi",
    handle: "@kenjit_dev",
    role: "Founding Engineer",
    company: "Arclight AI",
    initials: "KT",
    quote:
      "We audited bundle size and runtime CPU carefully—the IntersectionObserver pausing kept idle battery draw near zero.",
    metric: "0.2% idle CPU",
    rating: 5,
  },
  {
    id: "t-elena",
    author: "Elena Rostova",
    handle: "@erostova",
    role: "Creative Technologist",
    company: "Monolith Digital",
    initials: "ER",
    quote:
      "Controlled and uncontrolled props follow the exact React 19 ergonomics our team expects. Strict TypeScript with zero escape hatches.",
    metric: "0 TS errors",
    rating: 5,
  },
  {
    id: "t-marcus",
    author: "Marcus Vance",
    handle: "@mvance_ux",
    role: "Design Director",
    company: "Helios Pay",
    initials: "MV",
    quote:
      "Clients immediately ask how our product demos feel so responsive inside tiny embeds and ultrawide monitors alike.",
    metric: "+41% demo CTR",
    rating: 5,
    featured: true,
  },
  {
    id: "t-hannah",
    author: "Hannah Cho",
    handle: "@hcho_fe",
    role: "Senior UI Engineer",
    company: "Stratos Telemetry",
    initials: "HC",
    quote:
      "Finally a premium library that ships real loading, empty, and error states alongside flagship micro-interactions.",
    metric: "50/50 ship-ready",
    rating: 5,
  },
];

interface LaneConfig {
  id: string;
  direction: 1 | -1;
  speedMultiplier: number;
  initialFraction: number;
  items: TestimonialItem[];
}

const LANE_SPECS: ReadonlyArray<{
  id: string;
  direction: 1 | -1;
  speedMultiplier: number;
  initialFraction: number;
}> = [
  { id: "lane-0", direction: 1, speedMultiplier: 1.0, initialFraction: 0.04 },
  { id: "lane-1", direction: -1, speedMultiplier: 0.84, initialFraction: 0.48 },
  { id: "lane-2", direction: 1, speedMultiplier: 1.12, initialFraction: 0.24 },
];

export function Pro3DTestimonialWall({
  title = "Trusted by design-obsessed teams",
  subtitle = "Hover any lane to pause · click any quote to inspect",
  testimonials = DEFAULT_TESTIMONIALS,
  viewMode,
  defaultViewMode = "3d",
  onViewModeChange,
  paused,
  defaultPaused = false,
  onPausedChange,
  selectedId,
  defaultSelectedId = null,
  onSelectTestimonial,
  speed = 24,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: Pro3DTestimonialWallProps) {
  const uid = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const inView = useInViewActive(rootRef);
  const { spring, fluid, snappy, reduced } = useProMotion();

  const [activeView, setActiveView] = useControllable<TestimonialViewMode>(
    viewMode,
    defaultViewMode,
    onViewModeChange,
  );
  const [isPaused, setIsPaused] = useControllable<boolean>(
    paused,
    defaultPaused,
    onPausedChange,
  );
  const [activeCardId, setActiveCardId] = useControllable<string | null>(
    selectedId,
    defaultSelectedId,
  );

  const [hoveredLane, setHoveredLane] = useState<number | null>(null);
  const hoveredLaneRef = useRef<number | null>(null);

  const laneTrackRefs = useRef<Array<HTMLDivElement | null>>([null, null, null]);
  const laneOffsetsRef = useRef<number[]>([0, 0, 0]);
  const laneInitRef = useRef<boolean[]>([false, false, false]);
  const laneVelocityScaleRef = useRef<number[]>([1, 1, 1]);

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  const lanes = useMemo<LaneConfig[]>(() => {
    if (testimonials.length === 0) return [];
    const buckets: TestimonialItem[][] = [[], [], []];
    testimonials.forEach((item, idx) => {
      buckets[idx % 3].push(item);
    });
    // Guarantee every lane has at least 3 cards for smooth looping
    for (let i = 0; i < 3; i++) {
      if (buckets[i].length === 0) {
        buckets[i] = testimonials.slice(0, Math.min(3, testimonials.length));
      } else if (buckets[i].length < 3) {
        while (buckets[i].length < 3) {
          buckets[i].push(
            testimonials[(i + buckets[i].length) % testimonials.length],
          );
        }
      }
    }
    return LANE_SPECS.map((spec, idx) => ({
      ...spec,
      items: buckets[idx],
    }));
  }, [testimonials]);

  const selectedTestimonial = useMemo(() => {
    if (!activeCardId) return null;
    return testimonials.find((t) => t.id === activeCardId) ?? null;
  }, [activeCardId, testimonials]);

  const selectedIndex = useMemo(() => {
    if (!selectedTestimonial) return -1;
    return testimonials.findIndex((t) => t.id === selectedTestimonial.id);
  }, [selectedTestimonial, testimonials]);

  const selectCard = useCallback(
    (item: TestimonialItem | null) => {
      if (disabled && item !== null) return;
      setActiveCardId(item ? item.id : null);
      onSelectTestimonial?.(item);
    },
    [disabled, onSelectTestimonial, setActiveCardId],
  );

  const stepSpotlight = useCallback(
    (delta: number) => {
      if (testimonials.length === 0 || selectedIndex < 0) return;
      const nextIdx =
        (selectedIndex + delta + testimonials.length) % testimonials.length;
      selectCard(testimonials[nextIdx]);
    },
    [selectCard, selectedIndex, testimonials],
  );

  const setLaneHover = useCallback((laneIdx: number | null) => {
    hoveredLaneRef.current = laneIdx;
    setHoveredLane(laneIdx);
  }, []);

  // Focus close button when spotlight sheet opens
  useEffect(() => {
    if (selectedTestimonial && closeBtnRef.current) {
      closeBtnRef.current.focus();
    }
  }, [selectedTestimonial]);

  // Kinetic 3-lane vertical infinite marquee loop (pauses offscreen, on reduced motion, or when spotlight open)
  useEffect(() => {
    if (state !== "ready" || lanes.length === 0) return;
    if (reduced || !inView || disabled) return;

    let rafId = 0;
    let lastTs = 0;
    const clampedBaseSpeed = Math.max(8, Math.min(90, speed));

    const tick = (ts: number) => {
      if (lastTs === 0) lastTs = ts;
      const dt = Math.min(0.05, Math.max(0, (ts - lastTs) / 1000));
      lastTs = ts;

      const globalFreeze = isPaused || selectedTestimonial !== null;

      for (let i = 0; i < 3; i++) {
        const trackEl = laneTrackRefs.current[i];
        const spec = LANE_SPECS[i];
        if (!trackEl || !spec) continue;

        const halfHeight = trackEl.scrollHeight / 2;
        if (halfHeight <= 10) continue;

        if (!laneInitRef.current[i]) {
          laneOffsetsRef.current[i] = halfHeight * spec.initialFraction;
          laneInitRef.current[i] = true;
        }

        const targetScale =
          globalFreeze || hoveredLaneRef.current === i ? 0 : 1;
        // Exponential smoothing for silky hover deceleration & resumption
        const currentScale = laneVelocityScaleRef.current[i];
        const nextScale =
          currentScale + (targetScale - currentScale) * Math.min(1, dt * 11);
        laneVelocityScaleRef.current[i] =
          Math.abs(nextScale - targetScale) < 0.004 ? targetScale : nextScale;

        const deltaPx =
          clampedBaseSpeed *
          spec.speedMultiplier *
          laneVelocityScaleRef.current[i] *
          dt *
          spec.direction;

        let nextOffset = laneOffsetsRef.current[i] + deltaPx;
        if (nextOffset >= halfHeight) {
          nextOffset -= halfHeight;
        } else if (nextOffset < 0) {
          nextOffset += halfHeight;
        }
        laneOffsetsRef.current[i] = nextOffset;
        trackEl.style.transform = `translate3d(0, ${-nextOffset.toFixed(2)}px, 0)`;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [
    disabled,
    inView,
    isPaused,
    lanes.length,
    reduced,
    selectedTestimonial,
    speed,
    state,
  ]);

  const handleStageKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (!selectedTestimonial) return;
      if (e.key === "Escape") {
        e.preventDefault();
        selectCard(null);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        stepSpotlight(1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        stepSpotlight(-1);
      }
    },
    [selectCard, selectedTestimonial, stepSpotlight],
  );

  if (state !== "ready" || testimonials.length === 0) {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state === "ready" ? "empty" : state}
          title={
            state === "loading"
              ? "Loading customer voices…"
              : state === "error"
                ? "Testimonials feed unavailable"
                : "No testimonials configured"
          }
          detail={
            state === "error"
              ? "Could not load verified customer quotes for the 3D wall."
              : state === "empty"
                ? "Provide at least one testimonial item to render the marquee wall."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const is3D = activeView === "3d";

  return (
    <ProShell
      className={`@container flex h-full min-h-[360px] max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      <div
        ref={rootRef}
        onKeyDown={handleStageKeyDown}
        className="flex h-full min-h-0 flex-1 flex-col"
      >
        {/* Header Toolbar */}
        <header className="relative z-20 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/80 px-3 py-2.5 @[580px]:px-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-md bg-[var(--accent-soft)] text-[var(--accent)]">
                <Sparkles size={10} aria-hidden="true" />
              </span>
              <h3 className="truncate text-[12.5px] font-semibold tracking-tight text-[var(--fg)] @[580px]:text-[13.5px]">
                {title}
              </h3>
            </div>
            <p className="mt-0.5 truncate text-[10px] text-[var(--muted)]">
              {subtitle}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            {/* 3D / Flat Perspective Toggle */}
            <div
              role="radiogroup"
              aria-label="Wall perspective mode"
              className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5"
            >
              {(["3d", "flat"] as const).map((mode) => {
                const selected = activeView === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={disabled}
                    onClick={() => setActiveView(mode)}
                    className={`relative inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors @[540px]:px-2.5 ${
                      selected
                        ? "text-[var(--fg)]"
                        : "text-[var(--muted)] hover:text-[var(--fg-2)]"
                    } disabled:cursor-not-allowed`}
                  >
                    {selected && (
                      <motion.span
                        layoutId={`${uid}-view-pill`}
                        transition={spring}
                        className="absolute inset-0 rounded-full border border-[var(--border-hi)] bg-[var(--surface-3)]"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1">
                      {mode === "3d" ? (
                        <Box size={10} aria-hidden="true" />
                      ) : (
                        <Layers size={10} aria-hidden="true" />
                      )}
                      <span>{mode === "3d" ? "3D" : "Flat"}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Pause / Resume Toggle */}
            <button
              type="button"
              disabled={disabled || reduced}
              aria-pressed={isPaused}
              aria-label={isPaused ? "Resume testimonial marquee" : "Pause testimonial marquee"}
              onClick={() => setIsPaused((prev) => !prev)}
              className="inline-flex h-6 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 text-[10px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPaused ? (
                <>
                  <Play size={10} aria-hidden="true" />
                  <span className="hidden @[440px]:inline">Play</span>
                </>
              ) : (
                <>
                  <Pause size={10} aria-hidden="true" />
                  <span className="hidden @[440px]:inline">Pause</span>
                </>
              )}
            </button>
          </div>
        </header>

        {/* Isometric 3D Perspective Stage */}
        <div
          className="relative min-h-[290px] flex-1 overflow-hidden bg-[var(--canvas)]/60 @[580px]:min-h-[340px]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 50% 0%, var(--accent-soft), transparent 62%)",
          }}
        >
          {/* Smooth Edge Fade Mask Container */}
          <div
            className="relative h-full w-full overflow-hidden"
            style={{
              WebkitMaskImage:
                "linear-gradient(to bottom, transparent 0%, #000 13%, #000 87%, transparent 100%)",
              maskImage:
                "linear-gradient(to bottom, transparent 0%, #000 13%, #000 87%, transparent 100%)",
            }}
          >
            {/* 3D Tilted Marquee Plane */}
            <motion.div
              animate={{
                transform: is3D
                  ? "perspective(900px) rotateX(14deg) rotateY(-12deg) rotateZ(4deg) scale(1.06)"
                  : "perspective(900px) rotateX(0deg) rotateY(0deg) rotateZ(0deg) scale(1)",
              }}
              transition={fluid}
              className="mx-auto grid h-full w-[112%] -translate-x-[5.5%] grid-cols-3 gap-2 px-2 py-2 @[520px]:w-full @[520px]:translate-x-0 @[520px]:gap-3 @[520px]:px-4 @[860px]:max-w-[1160px] @[860px]:gap-4"
              style={{
                transformStyle: "preserve-3d",
                willChange: "transform",
              }}
            >
              {lanes.map((lane, laneIdx) => {
                const isLanePaused =
                  hoveredLane === laneIdx || isPaused || selectedTestimonial !== null;
                const duplicated = [...lane.items, ...lane.items];

                return (
                  <div
                    key={lane.id}
                    aria-label={`Testimonial lane ${laneIdx + 1}, scrolling ${
                      lane.direction === 1 ? "upward" : "downward"
                    }`}
                    onMouseEnter={() => setLaneHover(laneIdx)}
                    onMouseLeave={() => setLaneHover(null)}
                    onFocusCapture={() => setLaneHover(laneIdx)}
                    onBlurCapture={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                        setLaneHover(null);
                      }
                    }}
                    className={`relative h-[320px] min-w-0 overflow-hidden @[580px]:h-[380px] ${
                      reduced ? "overflow-y-auto" : ""
                    }`}
                  >
                    <div
                      ref={(el) => {
                        laneTrackRefs.current[laneIdx] = el;
                      }}
                      className="flex flex-col gap-2 @[520px]:gap-3"
                      style={{ willChange: "transform" }}
                    >
                      {duplicated.map((item, dupIdx) => {
                        const isClone = dupIdx >= lane.items.length;
                        const isSelected = activeCardId === item.id;
                        return (
                          <button
                            key={`${lane.id}-${item.id}-${dupIdx}`}
                            type="button"
                            disabled={disabled}
                            tabIndex={isClone ? -1 : 0}
                            aria-hidden={isClone || undefined}
                            aria-label={`Read full testimonial from ${item.author}, ${item.role} at ${item.company}`}
                            onClick={() => selectCard(item)}
                            className={`group flex w-full flex-col rounded-xl border p-2.5 text-left transition-all @[520px]:rounded-2xl @[520px]:p-3.5 ${
                              isSelected
                                ? "border-[var(--accent)] bg-[var(--surface)] shadow-[0_0_0_1px_var(--accent-soft)]"
                                : item.featured
                                  ? "border-[var(--border-hi)] bg-[var(--surface)]/95 hover:border-[var(--accent)]/70"
                                  : "border-[var(--border)] bg-[var(--surface)]/90 hover:border-[var(--border-hi)]"
                            } ${
                              isLanePaused && hoveredLane === laneIdx
                                ? "shadow-sm"
                                : ""
                            } disabled:cursor-not-allowed`}
                          >
                            {/* Author Header */}
                            <div className="flex items-center justify-between gap-1.5">
                              <div className="flex min-w-0 items-center gap-1.5 @[520px]:gap-2">
                                <span
                                  aria-hidden="true"
                                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-mono text-[9px] font-bold @[520px]:h-7 @[520px]:w-7 @[520px]:text-[10px] ${
                                    item.featured
                                      ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                                      : "border border-[var(--border-hi)] bg-[var(--surface-2)] text-[var(--fg)]"
                                  }`}
                                >
                                  {item.initials}
                                </span>
                                <div className="min-w-0">
                                  <p className="truncate text-[10.5px] font-semibold leading-tight text-[var(--fg)] @[520px]:text-[11.5px]">
                                    {item.author}
                                  </p>
                                  <p className="truncate text-[9px] text-[var(--muted)] @[520px]:text-[10px]">
                                    {item.company}
                                  </p>
                                </div>
                              </div>

                              <span className="hidden shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[8.5px] font-semibold text-[var(--fg-2)] @[640px]:inline-block">
                                {item.metric}
                              </span>
                            </div>

                            {/* Quote Body */}
                            <p className="mt-2 line-clamp-3 text-[10px] leading-relaxed text-[var(--fg-2)] @[520px]:line-clamp-4 @[520px]:text-[11px]">
                              &ldquo;{item.quote}&rdquo;
                            </p>

                            {/* Footer Stars + Inspect Cue */}
                            <div className="mt-2 flex items-center justify-between gap-1 border-t border-[var(--border)] pt-1.5">
                              <div
                                aria-label={`${item.rating} out of 5 stars`}
                                className="inline-flex items-center gap-0.5 text-[var(--accent)]"
                              >
                                {Array.from({ length: 5 }).map((_, starIdx) => (
                                  <Star
                                    key={starIdx}
                                    size={9}
                                    fill={
                                      starIdx < item.rating
                                        ? "currentColor"
                                        : "none"
                                    }
                                    aria-hidden="true"
                                  />
                                ))}
                              </div>
                              <span className="font-mono text-[8.5px] font-medium text-[var(--muted)] transition-colors group-hover:text-[var(--fg)]">
                                Inspect →
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </motion.div>
          </div>

          {/* Subtle Status Footer Pill inside Stage */}
          <div className="pointer-events-none absolute inset-x-3 bottom-2.5 z-10 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)]/90 px-2.5 py-1 font-mono text-[9.5px] font-medium text-[var(--fg-2)] backdrop-blur-md">
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${
                  isPaused || hoveredLane !== null || reduced
                    ? "bg-[var(--muted)]"
                    : "bg-[var(--accent)]"
                }`}
              />
              {reduced
                ? "Reduced motion · Static lanes"
                : hoveredLane !== null
                  ? `Lane 0${hoveredLane + 1} paused`
                  : isPaused
                    ? "Marquee paused"
                    : is3D
                      ? "Isometric 3D · 3 opposing lanes"
                      : "Flat projection · 3 opposing lanes"}
            </span>
            <span className="hidden rounded-full border border-[var(--border)] bg-[var(--surface)]/90 px-2.5 py-1 font-mono text-[9.5px] tabular-nums text-[var(--muted)] backdrop-blur-md @[460px]:inline-block">
              {testimonials.length} verified reviews
            </span>
          </div>

          {/* Click-Any-Card Spotlight Quote Sheet Overlay Inside Stage */}
          <AnimatePresence>
            {selectedTestimonial && (
              <motion.div
                key="spotlight-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0.01 : 0.18 }}
                onClick={() => selectCard(null)}
                className="absolute inset-0 z-30 flex items-center justify-center bg-[var(--canvas)]/72 p-3 backdrop-blur-md @[580px]:p-5"
              >
                <motion.div
                  role="dialog"
                  aria-modal="false"
                  aria-labelledby={`${uid}-spotlight-author`}
                  initial={
                    reduced
                      ? { opacity: 1 }
                      : { opacity: 0, y: 18, scale: 0.95 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={
                    reduced
                      ? { opacity: 0 }
                      : { opacity: 0, y: 12, scale: 0.96 }
                  }
                  transition={spring}
                  onClick={(e) => e.stopPropagation()}
                  className="relative flex w-full max-w-[460px] flex-col rounded-2xl border border-[var(--border-hi)] bg-[var(--surface)] p-4 shadow-2xl @[580px]:p-5"
                >
                  {/* Top Accent Hairline */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-5 top-0 h-[2px] rounded-full bg-[var(--accent)]"
                  />

                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] font-mono text-[12px] font-bold text-[var(--accent-fg)]"
                      >
                        {selectedTestimonial.initials}
                      </span>
                      <div className="min-w-0">
                        <h4
                          id={`${uid}-spotlight-author`}
                          className="truncate text-[13.5px] font-semibold text-[var(--fg)]"
                        >
                          {selectedTestimonial.author}
                        </h4>
                        <p className="truncate text-[11px] text-[var(--muted)]">
                          {selectedTestimonial.role} ·{" "}
                          <span className="text-[var(--fg-2)]">
                            {selectedTestimonial.company}
                          </span>
                        </p>
                      </div>
                    </div>

                    <button
                      ref={closeBtnRef}
                      type="button"
                      aria-label="Close testimonial spotlight"
                      onClick={() => selectCard(null)}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
                    >
                      <X size={13} aria-hidden="true" />
                    </button>
                  </div>

                  {/* Full Spotlight Quote */}
                  <blockquote className="relative mt-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/75 p-3.5 text-[12.5px] leading-relaxed text-[var(--fg)] @[580px]:text-[13.5px]">
                    <Quote
                      size={16}
                      aria-hidden="true"
                      className="mb-1.5 text-[var(--accent)] opacity-80"
                    />
                    <p>{selectedTestimonial.quote}</p>
                  </blockquote>

                  {/* Metrics + Navigation Footer */}
                  <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--fg)]">
                        {selectedTestimonial.metric}
                      </span>
                      <span className="font-mono text-[10px] text-[var(--muted)]">
                        {selectedTestimonial.handle}
                      </span>
                    </div>

                    <div className="inline-flex items-center gap-1">
                      <span className="mr-1 font-mono text-[10px] tabular-nums text-[var(--muted)]">
                        {selectedIndex + 1}/{testimonials.length}
                      </span>
                      <motion.button
                        type="button"
                        whileTap={reduced ? undefined : { scale: 0.94 }}
                        transition={snappy}
                        aria-label="Previous testimonial"
                        onClick={() => stepSpotlight(-1)}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
                      >
                        <ChevronLeft size={13} aria-hidden="true" />
                      </motion.button>
                      <motion.button
                        type="button"
                        whileTap={reduced ? undefined : { scale: 0.94 }}
                        transition={snappy}
                        aria-label="Next testimonial"
                        onClick={() => stepSpotlight(1)}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
                      >
                        <ChevronRight size={13} aria-hidden="true" />
                      </motion.button>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </ProShell>
  );
}

export default Pro3DTestimonialWall;
