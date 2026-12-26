"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import {
  ArrowUpRight,
  Bookmark,
  Check,
  Clock,
  Cpu,
  Globe,
  Layers,
  Sparkles,
  X,
} from "lucide-react";
import {
  EASE_FLUID,
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type SharedCardIconKey = "layers" | "sparkles" | "globe" | "cpu";

export interface SharedCardMetric {
  label: string;
  value: string;
}

export interface SharedElementCardItem {
  id: string;
  title: string;
  badge: string;
  category: string;
  metric: string;
  readTime: string;
  author: string;
  summary: string;
  highlights: string[];
  specs: SharedCardMetric[];
  icon: SharedCardIconKey;
  accentHex: string;
}

export interface ProSharedElementCardsProps {
  cards?: SharedElementCardItem[];
  expandedId?: string | null;
  defaultExpandedId?: string | null;
  onExpandedChange?: (id: string | null) => void;
  bookmarkedIds?: string[];
  defaultBookmarkedIds?: string[];
  onBookmarkedChange?: (ids: string[]) => void;
  title?: string;
  subtitle?: string;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

export const DEFAULT_SHARED_ELEMENT_CARDS: SharedElementCardItem[] = [
  {
    id: "spatial-grid",
    title: "Spatial Grid Engine",
    badge: "SYSTEM",
    category: "Layout Architecture",
    metric: "120 fps",
    readTime: "4 min",
    author: "Mina Sato",
    summary:
      "Interruptible shared-element projection across nested scroll containers without layout thrashing or sub-pixel jitter.",
    highlights: [
      "Deterministic FLIP bounding snapshots synced to compositor frames",
      "Container-query breakpoints scale smoothly from 360px to 1920px",
      "Automatic border-radius aspect correction during asymmetric morphs",
    ],
    specs: [
      { label: "Frame Budget", value: "4.1ms" },
      { label: "Shared Nodes", value: "24" },
      { label: "Layer Path", value: "GPU" },
    ],
    icon: "layers",
    accentHex: "#f75001",
  },
  {
    id: "kinetic-optics",
    title: "Kinetic Optics v4",
    badge: "SHADERS",
    category: "Surface Specular",
    metric: "0.4 ms",
    readTime: "6 min",
    author: "Devon Park",
    summary:
      "Physically inspired anisotropic sheen and hairline border refraction built for high-contrast OLED and paper light surfaces.",
    highlights: [
      "Zero React re-renders during continuous pointer specular sweeps",
      "Adaptive luminance clamp maintains WCAG AA legibility in Light mode",
      "Damped angular inertia preserves physical weight on rapid flicks",
    ],
    specs: [
      { label: "Pass Cost", value: "0.4ms" },
      { label: "Contrast", value: "AAA" },
      { label: "Color Space", value: "OKLCH" },
    ],
    icon: "sparkles",
    accentHex: "#3b82f6",
  },
  {
    id: "edge-mesh",
    title: "Zero-Hop Edge Mesh",
    badge: "INFRA",
    category: "Global Routing",
    metric: "14 ms",
    readTime: "5 min",
    author: "Riya Patel",
    summary:
      "Anycast state replication streaming incremental UI deltas from the nearest regional POP with atomic rollback guarantees.",
    highlights: [
      "Sub-15ms global P95 handshake across 34 edge regions",
      "Optimistic mutation queue reconciles cleanly after offline gaps",
      "Cryptographic deployment hashes pin every interactive bundle",
    ],
    specs: [
      { label: "Global P95", value: "14ms" },
      { label: "Active POPs", value: "34" },
      { label: "Failover", value: "0ms" },
    ],
    icon: "globe",
    accentHex: "#10b981",
  },
  {
    id: "neural-diff",
    title: "Semantic Diff Graph",
    badge: "AI CORE",
    category: "Code Intelligence",
    metric: "99.4%",
    readTime: "3 min",
    author: "Liam Chen",
    summary:
      "AST-aware change verification linking visual design tokens directly to runtime accessibility and motion telemetry.",
    highlights: [
      "Structural symbol graph isolates layout regressions before merge",
      "Reduced-motion snapshots verify instant-transition fallbacks",
      "Live contrast verification audits every token pair automatically",
    ],
    specs: [
      { label: "Precision", value: "99.4%" },
      { label: "Ruleset", value: "64" },
      { label: "Latency", value: "110ms" },
    ],
    icon: "cpu",
    accentHex: "#8b5cf6",
  },
];

function renderCardIcon(icon: SharedCardIconKey, size = 14): ReactNode {
  switch (icon) {
    case "layers":
      return <Layers size={size} aria-hidden="true" />;
    case "sparkles":
      return <Sparkles size={size} aria-hidden="true" />;
    case "globe":
      return <Globe size={size} aria-hidden="true" />;
    case "cpu":
      return <Cpu size={size} aria-hidden="true" />;
  }
}

export function ProSharedElementCards({
  cards = DEFAULT_SHARED_ELEMENT_CARDS,
  expandedId,
  defaultExpandedId = null,
  onExpandedChange,
  bookmarkedIds,
  defaultBookmarkedIds = ["spatial-grid"],
  onBookmarkedChange,
  title = "Shared-Element Architecture",
  subtitle = "Click any card to morph its container, emblem, badge, and title into an editorial sheet.",
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProSharedElementCardsProps) {
  const uid = useId();
  const { spring, fluid, snappy, reduced } = useProMotion();

  const [activeId, setActiveId] = useControllable<string | null>(
    expandedId,
    defaultExpandedId,
    onExpandedChange,
  );

  const [savedIds, setSavedIds] = useControllable<string[]>(
    bookmarkedIds,
    defaultBookmarkedIds,
    onBookmarkedChange,
  );

  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const triggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const lastFocusedIdRef = useRef<string | null>(null);

  const activeCard = useMemo(
    () => cards.find((c) => c.id === activeId) ?? null,
    [cards, activeId],
  );

  const closeSheet = useCallback(() => {
    const returnId = lastFocusedIdRef.current ?? activeId;
    setActiveId(null);
    if (returnId) {
      window.requestAnimationFrame(() => {
        triggerRefs.current[returnId]?.focus();
      });
    }
  }, [activeId, setActiveId]);

  const openCard = useCallback(
    (id: string) => {
      if (disabled) return;
      lastFocusedIdRef.current = id;
      setActiveId(id);
    },
    [disabled, setActiveId],
  );

  const toggleBookmark = useCallback(
    (id: string) => {
      if (disabled) return;
      setSavedIds((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
      );
    },
    [disabled, setSavedIds],
  );

  useEffect(() => {
    if (!activeCard) return;
    const focusFrame = window.requestAnimationFrame(() => {
      closeButtonRef.current?.focus();
    });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeSheet();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeCard, closeSheet]);

  if (state !== "ready") {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Preparing shared-element gallery…"
              : state === "error"
                ? "Architecture cards failed to load"
                : "No gallery cards available"
          }
          detail={
            state === "error"
              ? "Unable to fetch card telemetry records. Try reloading."
              : state === "empty"
                ? "Add at least one card item to explore shared-element transitions."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  if (cards.length === 0) {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind="empty"
          title="No gallery cards available"
          detail="Provide card entries to render the expanding shared-element grid."
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const savedCount = savedIds.filter((id) =>
    cards.some((c) => c.id === id),
  ).length;

  return (
    <ProShell
      className={`@container flex h-full min-h-[300px] max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      {/* Header Bar */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/75 px-3 py-2 @[520px]:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--accent-soft)] text-[var(--accent)]">
            <Layers size={12} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
              {title}
            </h3>
            <p className="truncate text-[10px] text-[var(--muted)]">
              {subtitle}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <span
            aria-label={`${savedCount} bookmarked cards`}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10px] tabular-nums text-[var(--muted)]"
          >
            <Bookmark
              size={10}
              aria-hidden="true"
              className={
                savedCount > 0
                  ? "fill-[var(--accent)] text-[var(--accent)]"
                  : ""
              }
            />
            <span>{savedCount} saved</span>
          </span>
        </div>
      </header>

      {/* Interactive Morphing Gallery Stage */}
      <LayoutGroup id={uid}>
        <div className="relative flex min-h-[250px] flex-1 flex-col overflow-hidden bg-[var(--canvas)]/55 p-2.5 @[520px]:min-h-[320px] @[520px]:p-4">
          <div
            role="list"
            aria-label="Architecture showcase cards"
            className="grid flex-1 grid-cols-2 gap-2 @[520px]:gap-3"
          >
            {cards.map((card) => {
              const isExpanded = activeCard?.id === card.id;
              const isSaved = savedIds.includes(card.id);

              if (isExpanded) {
                return (
                  <div
                    key={card.id}
                    role="listitem"
                    aria-hidden="true"
                    className="min-h-[106px] rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)]/30 @[520px]:min-h-[136px]"
                  />
                );
              }

              return (
                <div key={card.id} role="listitem" className="flex">
                  <motion.button
                    ref={(el) => {
                      triggerRefs.current[card.id] = el;
                    }}
                    type="button"
                    disabled={disabled}
                    layoutId={`${uid}-card-${card.id}`}
                    transition={fluid}
                    whileHover={
                      disabled || reduced ? undefined : { y: -2, scale: 1.008 }
                    }
                    whileTap={disabled || reduced ? undefined : { scale: 0.985 }}
                    onClick={() => openCard(card.id)}
                    aria-expanded={false}
                    aria-haspopup="dialog"
                    className="group relative flex w-full flex-col justify-between overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5 text-left transition-colors hover:border-[var(--border-hi)] disabled:cursor-not-allowed @[520px]:rounded-2xl @[520px]:p-3.5"
                  >
                    {/* Subtle Architectural Corner Wash */}
                    <motion.div
                      aria-hidden="true"
                      layoutId={`${uid}-wash-${card.id}`}
                      transition={fluid}
                      className="pointer-events-none absolute -top-10 -right-10 h-24 w-24 rounded-full blur-2xl transition-opacity duration-300 group-hover:opacity-40"
                      style={{
                        background: card.accentHex,
                        opacity: 0.16,
                      }}
                    />

                    {/* Top Emblem + Badge */}
                    <div className="relative z-10 flex items-start justify-between gap-1.5">
                      <motion.span
                        layoutId={`${uid}-emblem-${card.id}`}
                        transition={spring}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] @[520px]:h-8 @[520px]:w-8 @[520px]:rounded-xl"
                        style={{
                          background: `color-mix(in srgb, ${card.accentHex} 16%, var(--surface-2))`,
                          color: card.accentHex,
                        }}
                      >
                        {renderCardIcon(card.icon, 14)}
                      </motion.span>

                      <div className="flex items-center gap-1">
                        {isSaved && (
                          <span
                            aria-label="Bookmarked"
                            className="flex h-4 w-4 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]"
                          >
                            <Bookmark
                              size={9}
                              className="fill-current"
                              aria-hidden="true"
                            />
                          </span>
                        )}
                        <motion.span
                          layoutId={`${uid}-badge-${card.id}`}
                          transition={spring}
                          className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[8.5px] font-semibold tracking-wider text-[var(--fg-2)] @[520px]:px-2 @[520px]:text-[9.5px]"
                        >
                          {card.badge}
                        </motion.span>
                      </div>
                    </div>

                    {/* Title & Footer Metric */}
                    <div className="relative z-10 mt-3 space-y-1 @[520px]:mt-4">
                      <motion.h4
                        layoutId={`${uid}-title-${card.id}`}
                        transition={spring}
                        className="line-clamp-1 text-[12px] font-semibold tracking-tight text-[var(--fg)] @[520px]:text-[13.5px]"
                      >
                        {card.title}
                      </motion.h4>

                      <div className="flex items-center justify-between gap-1 text-[10px] text-[var(--muted)]">
                        <span className="truncate">{card.category}</span>
                        <span className="inline-flex shrink-0 items-center gap-0.5 font-mono text-[9.5px] font-medium tabular-nums text-[var(--fg-2)]">
                          {card.metric}
                          <ArrowUpRight
                            size={10}
                            aria-hidden="true"
                            className="opacity-60 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:opacity-100"
                          />
                        </span>
                      </div>
                    </div>
                  </motion.button>
                </div>
              );
            })}
          </div>

          {/* Expanded Editorial Detail Sheet (Shared-Element Morph Target) */}
          <AnimatePresence>
            {activeCard && (
              <div
                className="absolute inset-0 z-20 flex items-center justify-center p-2 @[520px]:p-4"
                role="dialog"
                aria-modal="true"
                aria-labelledby={`${uid}-expanded-title`}
              >
                {/* Translucent Click-to-Collapse Backdrop */}
                <motion.div
                  aria-hidden="true"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={
                    reduced
                      ? { duration: 0.01 }
                      : { duration: 0.22, ease: EASE_FLUID }
                  }
                  onClick={closeSheet}
                  className="absolute inset-0 bg-[var(--canvas)]/78 backdrop-blur-md"
                />

                {/* Morphed Shared-Element Editorial Sheet */}
                <motion.article
                  layoutId={`${uid}-card-${activeCard.id}`}
                  transition={fluid}
                  className="relative z-10 flex max-h-full w-full max-w-[600px] flex-col overflow-hidden rounded-2xl border border-[var(--border-hi)] bg-[var(--surface)] shadow-2xl"
                >
                  {/* Shared Accent Ambient Glow */}
                  <motion.div
                    aria-hidden="true"
                    layoutId={`${uid}-wash-${activeCard.id}`}
                    transition={fluid}
                    className="pointer-events-none absolute -top-16 -right-12 h-40 w-40 rounded-full blur-3xl"
                    style={{
                      background: activeCard.accentHex,
                      opacity: 0.22,
                    }}
                  />

                  {/* Sheet Header */}
                  <div className="relative z-10 flex items-center justify-between gap-2 border-b border-[var(--border)] px-3.5 py-2.5 @[520px]:px-5 @[520px]:py-3.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <motion.span
                        layoutId={`${uid}-emblem-${activeCard.id}`}
                        transition={spring}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hi)] @[520px]:h-9 @[520px]:w-9"
                        style={{
                          background: `color-mix(in srgb, ${activeCard.accentHex} 18%, var(--surface-2))`,
                          color: activeCard.accentHex,
                        }}
                      >
                        {renderCardIcon(activeCard.icon, 16)}
                      </motion.span>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <motion.span
                            layoutId={`${uid}-badge-${activeCard.id}`}
                            transition={spring}
                            className="inline-block rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 font-mono text-[9.5px] font-semibold tracking-wider text-[var(--fg-2)]"
                          >
                            {activeCard.badge}
                          </motion.span>
                          <motion.span
                            initial={reduced ? false : { opacity: 0, x: -6 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0 }}
                            transition={
                              reduced
                                ? { duration: 0.01 }
                                : { delay: 0.06, duration: 0.2 }
                            }
                            className="truncate text-[10.5px] text-[var(--muted)]"
                          >
                            {activeCard.category}
                          </motion.span>
                        </div>
                        <motion.h4
                          id={`${uid}-expanded-title`}
                          layoutId={`${uid}-title-${activeCard.id}`}
                          transition={spring}
                          className="mt-0.5 truncate text-[14px] font-semibold tracking-tight text-[var(--fg)] @[520px]:text-[16px]"
                        >
                          {activeCard.title}
                        </motion.h4>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <motion.button
                        type="button"
                        disabled={disabled}
                        aria-pressed={savedIds.includes(activeCard.id)}
                        aria-label={
                          savedIds.includes(activeCard.id)
                            ? `Remove ${activeCard.title} bookmark`
                            : `Bookmark ${activeCard.title}`
                        }
                        whileTap={reduced ? undefined : { scale: 0.9 }}
                        transition={snappy}
                        onClick={() => toggleBookmark(activeCard.id)}
                        className={`inline-flex h-7 items-center gap-1 rounded-full border px-2.5 text-[10.5px] font-medium transition ${
                          savedIds.includes(activeCard.id)
                            ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]"
                            : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-2)] hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
                        }`}
                      >
                        <Bookmark
                          size={11}
                          aria-hidden="true"
                          className={
                            savedIds.includes(activeCard.id)
                              ? "fill-current"
                              : ""
                          }
                        />
                        <span className="hidden @[440px]:inline">
                          {savedIds.includes(activeCard.id) ? "Saved" : "Save"}
                        </span>
                      </motion.button>

                      <motion.button
                        ref={closeButtonRef}
                        type="button"
                        aria-label="Close card details"
                        whileTap={reduced ? undefined : { scale: 0.9 }}
                        transition={snappy}
                        onClick={closeSheet}
                        className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
                      >
                        <X size={13} aria-hidden="true" />
                      </motion.button>
                    </div>
                  </div>

                  {/* Staggered Editorial Body */}
                  <div className="relative z-10 flex-1 space-y-3 overflow-y-auto px-3.5 py-3 @[520px]:space-y-4 @[520px]:px-5 @[520px]:py-4">
                    {/* Metadata Row */}
                    <motion.div
                      initial={reduced ? false : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={
                        reduced
                          ? { duration: 0.01 }
                          : { delay: 0.05, duration: 0.24, ease: EASE_FLUID }
                      }
                      className="flex flex-wrap items-center justify-between gap-2 text-[10.5px] text-[var(--muted)]"
                    >
                      <span>
                        Authored by{" "}
                        <strong className="font-medium text-[var(--fg)]">
                          {activeCard.author}
                        </strong>
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono text-[10px]">
                        <Clock size={10} aria-hidden="true" />
                        {activeCard.readTime} read
                      </span>
                    </motion.div>

                    {/* Editorial Summary */}
                    <motion.p
                      initial={reduced ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={
                        reduced
                          ? { duration: 0.01 }
                          : { delay: 0.09, duration: 0.25, ease: EASE_FLUID }
                      }
                      className="text-[12px] leading-relaxed text-[var(--fg-2)] @[520px]:text-[13px]"
                    >
                      {activeCard.summary}
                    </motion.p>

                    {/* 3-Column Spec Metrics */}
                    <motion.div
                      initial={reduced ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={
                        reduced
                          ? { duration: 0.01 }
                          : { delay: 0.13, duration: 0.26, ease: EASE_FLUID }
                      }
                      className="grid grid-cols-3 gap-2"
                    >
                      {activeCard.specs.map((spec) => (
                        <div
                          key={spec.label}
                          className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/80 px-2.5 py-2"
                        >
                          <div className="truncate text-[9.5px] text-[var(--muted)]">
                            {spec.label}
                          </div>
                          <div className="mt-0.5 font-mono text-[12.5px] font-semibold tabular-nums text-[var(--fg)] @[520px]:text-[14px]">
                            {spec.value}
                          </div>
                        </div>
                      ))}
                    </motion.div>

                    {/* Key Architectural Highlights */}
                    <motion.ul
                      initial={reduced ? false : { opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      transition={
                        reduced
                          ? { duration: 0.01 }
                          : { delay: 0.17, duration: 0.28, ease: EASE_FLUID }
                      }
                      className="space-y-1.5"
                    >
                      {activeCard.highlights.map((bullet) => (
                        <li
                          key={bullet}
                          className="flex items-start gap-2 text-[11px] leading-snug text-[var(--fg-2)] @[520px]:text-[12px]"
                        >
                          <span
                            className="mt-0.5 flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full"
                            style={{
                              background: `color-mix(in srgb, ${activeCard.accentHex} 18%, transparent)`,
                              color: activeCard.accentHex,
                            }}
                          >
                            <Check size={9} aria-hidden="true" />
                          </span>
                          <span>{bullet}</span>
                        </li>
                      ))}
                    </motion.ul>
                  </div>

                  {/* Sheet Footer */}
                  <motion.footer
                    initial={reduced ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={
                      reduced
                        ? { duration: 0.01 }
                        : { delay: 0.18, duration: 0.2 }
                    }
                    className="relative z-10 flex items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-2)]/70 px-3.5 py-2 @[520px]:px-5"
                  >
                    <span className="font-mono text-[9.5px] text-[var(--muted)]">
                      Press <kbd className="rounded border border-[var(--border-hi)] bg-[var(--surface)] px-1 py-0.5 text-[9px] text-[var(--fg)]">Esc</kbd> or click backdrop to collapse
                    </span>
                    <button
                      type="button"
                      onClick={closeSheet}
                      className="rounded-full border border-[var(--border-hi)] bg-[var(--surface)] px-3 py-1 text-[10.5px] font-semibold text-[var(--fg)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      Done
                    </button>
                  </motion.footer>
                </motion.article>
              </div>
            )}
          </AnimatePresence>
        </div>
      </LayoutGroup>
    </ProShell>
  );
}

export default ProSharedElementCards;
