"use client";

import { useCallback, useRef, useState, type KeyboardEvent } from "react";
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useTransform,
  type PanInfo,
  type Variants,
} from "motion/react";
import {
  ArrowRight,
  Code2,
  Layers,
  Waves,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { playSound } from "./ui-sound";

export interface DeckCard {
  id: string;
  index: string;
  title: string;
  description: string;
  tag: string;
  icon: LucideIcon;
  tint: string;
}

export const DECK_CARDS: readonly DeckCard[] = [
  {
    id: "zero-lock-in",
    index: "[01]",
    title: "Zero Dependencies Lock-in",
    description:
      "Pure React 19, Tailwind CSS, and Motion — paste straight into your repo and own every line.",
    tag: "Ownership",
    icon: Layers,
    tint: "#F75001",
  },
  {
    id: "copy-tsx-prompt",
    index: "[02]",
    title: "Copy TSX or AI Prompt",
    description:
      "Grab production TypeScript source or structured prompts ready to adapt in seconds.",
    tag: "Workflow",
    icon: Code2,
    tint: "#1A73F2",
  },
  {
    id: "spring-physics",
    index: "[03]",
    title: "120fps Spring Physics",
    description:
      "Interruptible gestures and velocity-aware springs calibrated to feel effortlessly physical.",
    tag: "Motion",
    icon: Zap,
    tint: "#34C759",
  },
  {
    id: "tactile-audio",
    index: "[04]",
    title: "Tactile Audio Feedback",
    description:
      "Zero-asset Web Audio synthesis adds crisp micro-clicks you can mute with one tap.",
    tag: "Sound",
    icon: Waves,
    tint: "#AF52DE",
  },
] as const;

interface DeckEntry {
  card: DeckCard;
  uid: number;
}

const SWIPE_OFFSET_THRESHOLD = 85;
const SWIPE_VELOCITY_THRESHOLD = 420;

const CARD_VARIANTS: Variants = {
  enter: {
    scale: 0.84,
    y: 34,
    opacity: 0,
  },
  exit: (dir: number) => ({
    x: (dir || 1) * 240,
    rotate: (dir || 1) * 14,
    opacity: 0,
    transition: { duration: 0.24, ease: [0.32, 0, 0.67, 0] },
  }),
};

interface SwipeCardItemProps {
  entry: DeckEntry;
  stackIndex: number;
  total: number;
  exitDir: 1 | -1;
  onThrow: (direction: 1 | -1) => void;
}

function SwipeCardItem({
  entry,
  stackIndex,
  total,
  exitDir,
  onThrow,
}: SwipeCardItemProps) {
  const isTop = stackIndex === 0;
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-160, 0, 160], [-14, 0, 14]);
  const dragOpacity = useTransform(
    x,
    [-220, -140, 0, 140, 220],
    [0.25, 0.85, 1, 0.85, 0.25],
  );
  const leftHintOpacity = useTransform(x, [-110, -24, 0], [1, 0.2, 0]);
  const rightHintOpacity = useTransform(x, [0, 24, 110], [0, 0.2, 1]);

  const Icon = entry.card.icon;
  const stackRotate =
    stackIndex === 0 ? 0 : stackIndex % 2 === 1 ? 1.8 : -1.5;

  const handleDragEnd = (
    _event: MouseEvent | TouchEvent | PointerEvent,
    info: PanInfo,
  ) => {
    const swiped =
      Math.abs(info.offset.x) > SWIPE_OFFSET_THRESHOLD ||
      Math.abs(info.velocity.x) > SWIPE_VELOCITY_THRESHOLD;

    if (swiped) {
      const dir: 1 | -1 = info.offset.x >= 0 ? 1 : -1;
      onThrow(dir);
    } else {
      animate(x, 0, {
        type: "spring",
        stiffness: 520,
        damping: 32,
      });
    }
  };

  return (
    <motion.div
      custom={exitDir}
      variants={CARD_VARIANTS}
      initial="enter"
      animate={{
        scale: 1 - stackIndex * 0.052,
        y: stackIndex * 10,
        rotate: stackRotate,
        opacity: Math.max(0.45, 1 - stackIndex * 0.16),
      }}
      exit="exit"
      transition={{ type: "spring", stiffness: 380, damping: 28 }}
      style={{ zIndex: total - stackIndex }}
      className="absolute inset-0 origin-bottom"
    >
      <motion.div
        drag={isTop ? "x" : false}
        dragElastic={0.85}
        onDragEnd={isTop ? handleDragEnd : undefined}
        style={isTop ? { x, rotate, opacity: dragOpacity } : undefined}
        whileTap={isTop ? { scale: 0.985 } : undefined}
        className={`relative flex h-full w-full flex-col justify-between overflow-hidden rounded-[20px] border border-[var(--border-hi)] bg-[var(--surface-2)] p-4 shadow-[0_14px_34px_-16px_rgba(0,0,0,0.65)] select-none ${
          isTop
            ? "cursor-grab touch-pan-y active:cursor-grabbing"
            : "pointer-events-none"
        }`}
      >
        {/* Subtle top accent sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-10 -top-10 h-28 w-28 rounded-full opacity-20 blur-2xl"
          style={{ background: entry.card.tint }}
        />

        {/* Top row: Icon + mono index */}
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2">
            <span
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-3)]"
              style={{ color: entry.card.tint }}
            >
              <Icon size={15} />
            </span>
            <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10px] text-[var(--muted)]">
              {entry.card.tag}
            </span>
          </div>

          <span
            className="font-mono text-[11px] font-medium"
            style={{ color: "var(--accent)" }}
          >
            {entry.card.index}
          </span>
        </div>

        {/* Center directional drag hint pills */}
        {isTop && (
          <>
            <motion.span
              aria-hidden="true"
              style={{ opacity: rightHintOpacity }}
              className="pointer-events-none absolute right-3 top-12 rounded-full border border-[var(--border-hi)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10px] text-[var(--fg)]"
            >
              Next →
            </motion.span>
            <motion.span
              aria-hidden="true"
              style={{ opacity: leftHintOpacity }}
              className="pointer-events-none absolute left-3 top-12 rounded-full border border-[var(--border-hi)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10px] text-[var(--fg)]"
            >
              ← Skip
            </motion.span>
          </>
        )}

        {/* Bottom row: Title & micro-copy */}
        <div className="relative z-10 mt-auto pt-3">
          <h4 className="text-[15px] font-semibold tracking-[-0.025em] text-[var(--fg)]">
            {entry.card.title}
          </h4>
          <p className="mt-1 text-[12px] leading-relaxed text-[var(--muted)]">
            {entry.card.description}
          </p>
        </div>
      </motion.div>
    </motion.div>
  );
}

export interface SwipeDeckProps {
  className?: string;
}

export function SwipeDeck({ className = "" }: SwipeDeckProps) {
  const uidRef = useRef<number>(DECK_CARDS.length);
  const [exitDir, setExitDir] = useState<1 | -1>(1);
  const [deck, setDeck] = useState<DeckEntry[]>(() =>
    DECK_CARDS.map((card, i) => ({ card, uid: i })),
  );

  const cycleCard = useCallback((direction: 1 | -1 = 1) => {
    setExitDir(direction);
    playSound("pop");
    setDeck((prev) => {
      if (prev.length === 0) return prev;
      const [head, ...rest] = prev;
      uidRef.current += 1;
      return [...rest, { card: head.card, uid: uidRef.current }];
    });
  }, []);

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight" || event.key === " ") {
      event.preventDefault();
      cycleCard(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      cycleCard(-1);
    }
  };

  const activeCard = deck[0]?.card;

  return (
    <div
      className={`flex flex-col gap-4 ${className}`}
      onKeyDown={handleKeyDown}
    >
      {/* 3D Stacked Card Stage */}
      <div
        role="region"
        aria-label="Draggable craft card deck. Drag horizontally or use the Next card button."
        aria-roledescription="carousel"
        tabIndex={0}
        className="relative mx-auto h-[176px] w-full max-w-[340px] pb-4 focus-visible:rounded-[20px]"
      >
        <div className="relative h-[152px] w-full">
          <AnimatePresence initial={false} custom={exitDir}>
            {deck.map((entry, idx) => (
              <SwipeCardItem
                key={entry.uid}
                entry={entry}
                stackIndex={idx}
                total={deck.length}
                exitDir={exitDir}
                onThrow={cycleCard}
              />
            ))}
          </AnimatePresence>
        </div>
      </div>

      {/* Footer Controls: Progress Pills + Next Card Button */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5" aria-hidden="true">
          {DECK_CARDS.map((card) => {
            const isCurrent = activeCard?.id === card.id;
            return (
              <span
                key={card.id}
                className="h-1.5 rounded-full transition-all duration-200"
                style={{
                  width: isCurrent ? 18 : 6,
                  background: isCurrent ? "var(--accent)" : "var(--border-hi)",
                }}
              />
            );
          })}
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.95 }}
          onClick={() => cycleCard(1)}
          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 text-[12px] font-medium text-[var(--fg-2)] transition-colors hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
        >
          <span>Next card</span>
          <ArrowRight size={12} style={{ color: "var(--accent)" }} />
        </motion.button>
      </div>
    </div>
  );
}
