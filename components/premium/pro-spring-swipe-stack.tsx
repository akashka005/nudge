"use client";

import {
  useCallback,
  useMemo,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useTransform,
  type PanInfo,
} from "motion/react";
import {
  Check,
  GitPullRequest,
  Globe,
  Layers,
  Palette,
  RotateCcw,
  Sparkles,
  Star,
  Undo2,
  Webhook,
  X,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useProMotion,
} from "./_shared/motion";

export type SwipeDirection = "keep" | "pass" | "super";

export type SwipeCardIconKey =
  | "pr"
  | "tokens"
  | "cache"
  | "shader"
  | "webhook";

export interface SwipeCardItem {
  id: string;
  title: string;
  subtitle: string;
  tag: string;
  author: string;
  delta: string;
  checkLabel: string;
  summary: string;
  icon: SwipeCardIconKey;
  accentHex: string;
}

export interface SwipeDecisionRecord {
  card: SwipeCardItem;
  direction: SwipeDirection;
}

export interface ProSpringSwipeStackProps {
  cards?: SwipeCardItem[];
  onDecision?: (record: SwipeDecisionRecord) => void;
  onUndo?: (record: SwipeDecisionRecord) => void;
  onReset?: () => void;
  title?: string;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

export const DEFAULT_SWIPE_CARDS: SwipeCardItem[] = [
  {
    id: "pr-418",
    title: "PR #418",
    subtitle: "Zero-Copy Stream Parser",
    tag: "Core Runtime",
    author: "@mira",
    delta: "+312 / -184",
    checkLabel: "14/14 checks",
    summary:
      "Replaces buffered UTF-8 chunk splitting with incremental view slices, cutting peak worker heap by 38%.",
    icon: "pr",
    accentHex: "#10b981",
  },
  {
    id: "design-token-v3",
    title: "Design Token v3",
    subtitle: "OKLCH Contrast Surfaces",
    tag: "Design System",
    author: "@noah",
    delta: "48 tokens",
    checkLabel: "WCAG AAA",
    summary:
      "Harmonizes hairline borders, surface elevation ramps, and accent focus rings across Light and OLED Dark themes.",
    icon: "tokens",
    accentHex: "#f75001",
  },
  {
    id: "edge-cache-policy",
    title: "Edge Cache Policy",
    subtitle: "Regional SWR Stale Guard",
    tag: "Edge Infra",
    author: "@sara",
    delta: "34 POPs",
    checkLabel: "P95 -42ms",
    summary:
      "Enables background revalidation with per-tenant cache tags and deterministic stale-if-error shielding.",
    icon: "cache",
    accentHex: "#3b82f6",
  },
  {
    id: "shader-pipeline",
    title: "Shader Pipeline",
    subtitle: "Diffraction Specular Pass",
    tag: "Graphics",
    author: "@kai",
    delta: "0.3ms/frame",
    checkLabel: "60fps locked",
    summary:
      "Consolidates three overlapping blend layers into a single precomputed LUT gradient pass with reduced overdraw.",
    icon: "shader",
    accentHex: "#8b5cf6",
  },
  {
    id: "billing-webhook",
    title: "Billing Webhook",
    subtitle: "Idempotent Ledger Retry",
    tag: "Payments",
    author: "@elena",
    delta: "HMAC-SHA256",
    checkLabel: "0 duplicates",
    summary:
      "Adds monotonic event sequence locking and dead-letter replay auditing for multi-currency invoice webhooks.",
    icon: "webhook",
    accentHex: "#f59e0b",
  },
];

function renderCardIcon(icon: SwipeCardIconKey): ReactNode {
  switch (icon) {
    case "pr":
      return <GitPullRequest size={14} aria-hidden="true" />;
    case "tokens":
      return <Palette size={14} aria-hidden="true" />;
    case "cache":
      return <Globe size={14} aria-hidden="true" />;
    case "shader":
      return <Sparkles size={14} aria-hidden="true" />;
    case "webhook":
      return <Webhook size={14} aria-hidden="true" />;
  }
}

interface ActiveSwipeCardProps {
  card: SwipeCardItem;
  disabled: boolean;
  reduced: boolean;
  indexInDeck: number;
  totalCards: number;
  onSwipe: (direction: SwipeDirection) => void;
}

interface ExitCustom {
  dir: SwipeDirection;
  reduced: boolean;
}

const EXIT_VARIANTS = {
  exit: ({ dir, reduced }: ExitCustom) => {
    if (reduced) {
      return {
        opacity: 0,
        transition: { duration: 0.01 },
      };
    }
    if (dir === "keep") {
      return {
        x: 340,
        y: -18,
        rotate: 18,
        opacity: 0,
        transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
      };
    }
    if (dir === "pass") {
      return {
        x: -340,
        y: -18,
        rotate: -18,
        opacity: 0,
        transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
      };
    }
    return {
      x: 0,
      y: -270,
      scale: 1.04,
      opacity: 0,
      transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] as const },
    };
  },
};

function ActiveSwipeCard({
  card,
  disabled,
  reduced,
  indexInDeck,
  totalCards,
  onSwipe,
}: ActiveSwipeCardProps) {
  const { spring } = useProMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const rotate = useTransform(x, [-190, 0, 190], [-14, 0, 14]);
  const keepOpacity = useTransform(x, [22, 92], [0, 1]);
  const keepScale = useTransform(x, [22, 92], [0.86, 1]);
  const passOpacity = useTransform(x, [-22, -92], [0, 1]);
  const passScale = useTransform(x, [-22, -92], [0.86, 1]);
  const superOpacity = useTransform([x, y], (latest: number[]) => {
    const lx = latest[0] ?? 0;
    const ly = latest[1] ?? 0;
    if (Math.abs(lx) > 85) return 0;
    const raw = (-ly - 20) / 68;
    return Math.max(0, Math.min(1, raw));
  });
  const superScale = useTransform(superOpacity, [0, 1], [0.86, 1]);

  const handleDragEnd = useCallback(
    (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
      if (disabled) return;
      const { offset, velocity } = info;
      if (offset.x > 84 || velocity.x > 460) {
        onSwipe("keep");
        return;
      }
      if (offset.x < -84 || velocity.x < -460) {
        onSwipe("pass");
        return;
      }
      if (
        (offset.y < -74 || velocity.y < -440) &&
        Math.abs(offset.x) < 120
      ) {
        onSwipe("super");
      }
    },
    [disabled, onSwipe],
  );

  return (
    <motion.article
      style={reduced ? undefined : { x, y, rotate }}
      drag={!disabled && !reduced}
      dragConstraints={{ left: 0, right: 0, top: 0, bottom: 0 }}
      dragElastic={0.85}
      dragSnapToOrigin
      onDragEnd={handleDragEnd}
      initial={reduced ? { opacity: 1 } : { scale: 0.94, y: 12, opacity: 0 }}
      animate={{ scale: 1, y: 0, opacity: 1 }}
      variants={EXIT_VARIANTS}
      exit="exit"
      transition={spring}
      whileDrag={reduced ? undefined : { scale: 1.02, cursor: "grabbing" }}
      aria-label={`${card.title}: ${card.subtitle}. Card ${indexInDeck} of ${totalCards}.`}
      className={`absolute inset-0 z-20 flex flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-hi)] bg-[var(--surface)] p-3.5 shadow-lg select-none @[520px]:p-5 ${
        disabled || reduced ? "cursor-default" : "cursor-grab touch-none"
      }`}
    >
      {/* Top Color Accent Hairline */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[3px]"
        style={{ background: card.accentHex }}
      />

      {/* Directional Stamp Badges (Dynamic opacity via useTransform) */}
      <motion.div
        aria-hidden="true"
        style={{ opacity: keepOpacity, scale: keepScale }}
        className="pointer-events-none absolute top-4 left-4 z-30 -rotate-12 rounded-lg border-2 border-emerald-500 bg-emerald-500/15 px-2.5 py-1 font-mono text-[12px] font-bold tracking-widest text-emerald-400 backdrop-blur-xs [[data-theme=light]_&]:text-emerald-700"
      >
        KEEP
      </motion.div>

      <motion.div
        aria-hidden="true"
        style={{ opacity: passOpacity, scale: passScale }}
        className="pointer-events-none absolute top-4 right-4 z-30 rotate-12 rounded-lg border-2 border-rose-500 bg-rose-500/15 px-2.5 py-1 font-mono text-[12px] font-bold tracking-widest text-rose-400 backdrop-blur-xs [[data-theme=light]_&]:text-rose-700"
      >
        PASS
      </motion.div>

      <motion.div
        aria-hidden="true"
        style={{ opacity: superOpacity, scale: superScale }}
        className="pointer-events-none absolute bottom-4 left-1/2 z-30 -translate-x-1/2 rounded-lg border-2 border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-1 font-mono text-[12px] font-bold tracking-widest text-[var(--accent)] backdrop-blur-xs"
      >
        SUPER
      </motion.div>

      {/* Card Header */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[var(--border-hi)]"
            style={{
              background: `color-mix(in srgb, ${card.accentHex} 16%, var(--surface-2))`,
              color: card.accentHex,
            }}
          >
            {renderCardIcon(card.icon)}
          </span>
          <div className="min-w-0">
            <h4 className="truncate text-[13.5px] font-semibold tracking-tight text-[var(--fg)] @[520px]:text-[15px]">
              {card.title}
            </h4>
            <p className="truncate text-[11px] font-medium text-[var(--fg-2)]">
              {card.subtitle}
            </p>
          </div>
        </div>

        <span className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 font-mono text-[9.5px] font-medium text-[var(--muted)]">
          {card.tag}
        </span>
      </div>

      {/* Summary Body */}
      <p className="my-2.5 line-clamp-3 text-[11.5px] leading-relaxed text-[var(--fg-2)] @[520px]:text-[12.5px]">
        {card.summary}
      </p>

      {/* Bottom Telemetry Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5 font-mono text-[10px] text-[var(--muted)]">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-[var(--fg)]">{card.author}</span>
          <span className="rounded bg-[var(--surface-2)] px-1.5 py-0.5 text-[9.5px] text-[var(--fg-2)]">
            {card.delta}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-emerald-400 [[data-theme=light]_&]:text-emerald-700">
          <Check size={10} aria-hidden="true" />
          {card.checkLabel}
        </span>
      </div>
    </motion.article>
  );
}

export function ProSpringSwipeStack({
  cards = DEFAULT_SWIPE_CARDS,
  onDecision,
  onUndo,
  onReset,
  title = "Physics Review Queue",
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProSpringSwipeStackProps) {
  const { spring, snappy, reduced } = useProMotion();

  const [history, setHistory] = useState<SwipeDecisionRecord[]>([]);
  const [exitDirection, setExitDirection] = useState<SwipeDirection>("keep");
  const [announcement, setAnnouncement] = useState("");

  const swipedIds = useMemo(
    () => new Set(history.map((item) => item.card.id)),
    [history],
  );

  const remainingCards = useMemo(
    () => cards.filter((card) => !swipedIds.has(card.id)),
    [cards, swipedIds],
  );

  const topCard = remainingCards[0] ?? null;

  const counts = useMemo(() => {
    let keep = 0;
    let pass = 0;
    let superCount = 0;
    for (let i = 0; i < history.length; i++) {
      const dir = history[i].direction;
      if (dir === "keep") keep++;
      else if (dir === "pass") pass++;
      else superCount++;
    }
    return { keep, pass, superCount };
  }, [history]);

  const commitSwipe = useCallback(
    (direction: SwipeDirection) => {
      if (disabled || !topCard) return;
      setExitDirection(direction);
      const record: SwipeDecisionRecord = { card: topCard, direction };
      setHistory((prev) => [...prev, record]);
      setAnnouncement(
        `${topCard.title} marked ${direction.toUpperCase()}. ${Math.max(0, remainingCards.length - 1)} cards remaining.`,
      );
      onDecision?.(record);
    },
    [disabled, onDecision, remainingCards.length, topCard],
  );

  const handleUndo = useCallback(() => {
    if (disabled || history.length === 0) return;
    const popped = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setAnnouncement(`Restored ${popped.card.title} to top of review stack.`);
    onUndo?.(popped);
  }, [disabled, history, onUndo]);

  const handleReset = useCallback(() => {
    if (disabled) return;
    setHistory([]);
    setAnnouncement(`Review stack reset to ${cards.length} cards.`);
    onReset?.();
  }, [cards.length, disabled, onReset]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (disabled) return;
      if (event.key === "ArrowRight") {
        event.preventDefault();
        commitSwipe("keep");
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        commitSwipe("pass");
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        commitSwipe("super");
      } else if (
        event.key === "Backspace" ||
        ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z")
      ) {
        event.preventDefault();
        handleUndo();
      }
    },
    [commitSwipe, disabled, handleUndo],
  );

  if (state !== "ready") {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Loading review decision stack…"
              : state === "error"
                ? "Decision queue unavailable"
                : "No review cards queued"
          }
          detail={
            state === "error"
              ? "Could not load pull requests and release checks."
              : state === "empty"
                ? "Your triage queue is clear."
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
          title="No review cards queued"
          detail="Supply cards to triage with physics swipe gestures."
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const visibleBackCards = remainingCards.slice(1, 3);
  const currentCardNumber = Math.min(cards.length, history.length + 1);

  return (
    <ProShell
      className={`@container flex h-full min-h-[320px] max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      {/* Top Status & Tally Bar */}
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
              Drag, flick, or use ← ↑ → arrow keys
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 font-mono text-[9.5px] tabular-nums">
          <span
            aria-label={`${counts.pass} passed`}
            className="rounded-full border border-rose-500/30 bg-rose-500/10 px-1.5 py-0.5 text-rose-400 [[data-theme=light]_&]:text-rose-700"
          >
            {counts.pass}
          </span>
          <span
            aria-label={`${counts.superCount} super`}
            className="rounded-full border border-[var(--accent)]/35 bg-[var(--accent-soft)] px-1.5 py-0.5 text-[var(--accent)]"
          >
            {counts.superCount}
          </span>
          <span
            aria-label={`${counts.keep} kept`}
            className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-emerald-400 [[data-theme=light]_&]:text-emerald-700"
          >
            {counts.keep}
          </span>
          <span className="ml-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[var(--muted)]">
            {remainingCards.length}/{cards.length}
          </span>
        </div>
      </header>

      {/* Interactive Card Deck Stage */}
      <div
        tabIndex={disabled ? -1 : 0}
        onKeyDown={handleKeyDown}
        role="region"
        aria-label="Swipeable review card stack. Use Left arrow to pass, Right arrow to keep, Up arrow to super prioritize, and Backspace to undo."
        className="dot-grid-bg relative flex min-h-[208px] flex-1 flex-col items-center justify-center overflow-hidden bg-[var(--canvas)]/60 px-4 py-4 outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-inset @[520px]:min-h-[250px]"
      >
        <div className="relative h-[176px] w-full max-w-[340px] @[520px]:h-[196px] @[520px]:max-w-[390px]">
          {/* Underlying Depth Cards */}
          {visibleBackCards.map((card, i) => {
            const depth = i + 1;
            return (
              <motion.div
                key={card.id}
                aria-hidden="true"
                animate={{
                  scale: 1 - depth * 0.045,
                  y: depth * 11,
                  opacity: 1 - depth * 0.24,
                }}
                transition={spring}
                style={{ zIndex: 10 - depth }}
                className="pointer-events-none absolute inset-0 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] shadow-sm"
              />
            );
          })}

          {/* Top Draggable Card or Empty Deck Completion Card */}
          <AnimatePresence
            mode="popLayout"
            custom={{ dir: exitDirection, reduced }}
          >
            {topCard ? (
              <ActiveSwipeCard
                key={topCard.id}
                card={topCard}
                disabled={disabled}
                reduced={reduced}
                indexInDeck={currentCardNumber}
                totalCards={cards.length}
                onSwipe={commitSwipe}
              />
            ) : (
              <motion.div
                key="deck-empty"
                initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={spring}
                className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-[var(--border-hi)] bg-[var(--surface)] p-4 text-center shadow-md"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-500">
                  <Check size={16} aria-hidden="true" />
                </span>
                <div>
                  <h4 className="text-[13px] font-semibold text-[var(--fg)]">
                    All {cards.length} items triaged
                  </h4>
                  <p className="mt-0.5 font-mono text-[10.5px] text-[var(--muted)]">
                    {counts.keep} kept · {counts.superCount} super ·{" "}
                    {counts.pass} passed
                  </p>
                </div>
                <motion.button
                  type="button"
                  disabled={disabled}
                  whileTap={reduced ? undefined : { scale: 0.95 }}
                  transition={snappy}
                  onClick={handleReset}
                  className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3.5 py-1.5 text-[11px] font-semibold text-[var(--accent-fg)] transition hover:brightness-110 disabled:cursor-not-allowed"
                >
                  <RotateCcw size={11} aria-hidden="true" />
                  <span>Reset Stack</span>
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <span role="status" aria-live="polite" className="sr-only">
          {announcement}
        </span>
      </div>

      {/* Bottom Decision Controls + Undo */}
      <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-2)]/75 px-3 py-2 @[520px]:px-4">
        <motion.button
          type="button"
          disabled={disabled || history.length === 0}
          whileTap={reduced ? undefined : { scale: 0.93 }}
          transition={snappy}
          onClick={handleUndo}
          aria-label="Undo last swipe decision"
          className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[10.5px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Undo2 size={11} aria-hidden="true" />
          <span>Undo</span>
        </motion.button>

        <div className="flex items-center gap-1.5">
          <motion.button
            type="button"
            disabled={disabled || !topCard}
            whileHover={disabled || reduced || !topCard ? undefined : { y: -1 }}
            whileTap={disabled || reduced || !topCard ? undefined : { scale: 0.92 }}
            transition={snappy}
            onClick={() => commitSwipe("pass")}
            aria-label="Pass current card"
            className="inline-flex items-center gap-1 rounded-full border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-[10.5px] font-semibold text-rose-400 transition hover:bg-rose-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 @[520px]:px-3 [[data-theme=light]_&]:text-rose-700"
          >
            <X size={12} aria-hidden="true" />
            <span>Pass</span>
          </motion.button>

          <motion.button
            type="button"
            disabled={disabled || !topCard}
            whileHover={disabled || reduced || !topCard ? undefined : { y: -1 }}
            whileTap={disabled || reduced || !topCard ? undefined : { scale: 0.92 }}
            transition={snappy}
            onClick={() => commitSwipe("super")}
            aria-label="Super prioritize current card"
            className="inline-flex items-center gap-1 rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2.5 py-1 text-[10.5px] font-semibold text-[var(--accent)] transition hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] disabled:cursor-not-allowed disabled:opacity-40 @[520px]:px-3"
          >
            <Star size={11} aria-hidden="true" />
            <span>Super</span>
          </motion.button>

          <motion.button
            type="button"
            disabled={disabled || !topCard}
            whileHover={disabled || reduced || !topCard ? undefined : { y: -1 }}
            whileTap={disabled || reduced || !topCard ? undefined : { scale: 0.92 }}
            transition={snappy}
            onClick={() => commitSwipe("keep")}
            aria-label="Keep current card"
            className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[10.5px] font-semibold text-emerald-400 transition hover:bg-emerald-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-40 @[520px]:px-3 [[data-theme=light]_&]:text-emerald-700"
          >
            <Check size={12} aria-hidden="true" />
            <span>Keep</span>
          </motion.button>
        </div>

        <motion.button
          type="button"
          disabled={disabled || history.length === 0}
          whileTap={reduced ? undefined : { scale: 0.93 }}
          transition={snappy}
          onClick={handleReset}
          aria-label="Reset swipe stack"
          className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[10.5px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RotateCcw size={11} aria-hidden="true" />
          <span className="hidden @[440px]:inline">Reset</span>
        </motion.button>
      </footer>
    </ProShell>
  );
}

export default ProSpringSwipeStack;
