"use client";

import { Suspense, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ChevronLeft,
  ChevronRight,
  Code2,
  Keyboard,
  Mouse,
  MousePointer2,
  MousePointerClick,
  MoveHorizontal,
  Pause,
  Play,
} from "lucide-react";
import type { Entry } from "../catalog";
import { RareFlower } from "../ui/rare-flower";
import { playSound } from "../ui/ui-sound";

const SLIDE_DURATION_MS = 4800;

const GESTURE_ICONS: Record<Entry["gesture"], typeof MousePointerClick> = {
  Hover: MousePointer2,
  Press: MousePointerClick,
  Drag: MoveHorizontal,
  Type: Keyboard,
  Scroll: Mouse,
  Auto: Play,
};

export function LiveTour({
  demos,
  onOpenStudio,
}: {
  demos: Entry[];
  onOpenStudio: (entry: Entry) => void;
}) {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [paused, setPaused] = useState(false);

  const count = demos.length;
  const safeIndex = count > 0 ? ((index % count) + count) % count : 0;
  const item = count > 0 ? demos[safeIndex] : null;

  useEffect(() => {
    if (paused || count <= 1) return;
    const timer = setTimeout(() => {
      setDirection(1);
      setIndex((current) => (current + 1) % count);
    }, SLIDE_DURATION_MS);
    return () => clearTimeout(timer);
  }, [paused, safeIndex, count]);

  if (!item) {
    return (
      <div className="p-6 text-center sm:p-8">
        <h2
          id="modal-title"
          className="text-xl font-semibold text-[var(--fg)]"
        >
          Live Tour
        </h2>
        <p className="mt-2 text-[14px] text-[var(--muted)]">
          No interactive demos available to showcase right now.
        </p>
      </div>
    );
  }

  const GestureIcon = GESTURE_ICONS[item.gesture];

  function goPrev() {
    playSound("tick");
    setDirection(-1);
    setIndex((safeIndex - 1 + count) % count);
  }

  function goNext() {
    playSound("tick");
    setDirection(1);
    setIndex((safeIndex + 1) % count);
  }

  function togglePaused() {
    playSound("tick");
    setPaused((p) => !p);
  }

  return (
    <div className="p-5 sm:p-8">
      {/* Header */}
      <div className="pr-10">
        <div className="flex flex-wrap items-center gap-2 font-mono text-[11.5px]">
          <RareFlower className="h-3.5 w-3.5 text-[var(--accent)]" />
          <span className="text-[var(--accent)]">
            [LIVE TOUR · {safeIndex + 1}/{count}]
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[10.5px] text-[var(--fg-2)]">
            <GestureIcon size={10} className="text-[var(--accent)]" />
            {item.gesture}
          </span>
          <span className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[10.5px] text-[var(--muted)]">
            {paused ? "Paused" : "Auto-playing"}
          </span>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={item.slug}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
          >
            <h2
              id="modal-title"
              className="mt-2 text-2xl font-semibold tracking-[-0.035em] text-[var(--fg)] sm:text-3xl"
            >
              {item.name}
            </h2>
            <p className="mt-1 text-[14px] leading-relaxed text-[var(--muted)]">
              {item.description}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Stage with Spring Cross-Fade & Live Accent Progress Bar */}
      <div
        className="studio-stage relative mt-5 overflow-hidden rounded-[24px]"
        onPointerDown={() => setPaused(true)}
        onFocus={() => setPaused(true)}
      >
        <AnimatePresence mode="wait" initial={false} custom={direction}>
          <motion.div
            key={`${item.slug}-${safeIndex}`}
            custom={direction}
            variants={{
              enter: (dir: number) => ({
                opacity: 0,
                x: dir * 24,
                scale: 0.98,
              }),
              center: {
                opacity: 1,
                x: 0,
                scale: 1,
              },
              exit: (dir: number) => ({
                opacity: 0,
                x: dir * -24,
                scale: 0.98,
              }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: "spring", stiffness: 360, damping: 30 }}
          >
            <div
              data-preview={item.slug}
              className={
                "demo " + item.tone + (item.number ? " example" : "")
              }
            >
              <div className="flex h-full w-full items-center justify-center">
                <Suspense
                  fallback={
                    <span className="font-mono text-xs text-[var(--muted)]">
                      Loading…
                    </span>
                  }
                >
                  <item.Preview />
                </Suspense>
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Live Progress Bar Track */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 bottom-2.5 h-[3px] overflow-hidden rounded-full bg-white/12"
        >
          {!paused && count > 1 ? (
            <motion.div
              key={`progress-${safeIndex}`}
              className="h-full w-full origin-left rounded-full bg-[var(--accent)]"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{
                duration: SLIDE_DURATION_MS / 1000,
                ease: "linear",
              }}
            />
          ) : (
            <div
              className="h-full rounded-full bg-[var(--accent)]/60 transition-all duration-300"
              style={{ width: `${((safeIndex + 1) / count) * 100}%` }}
            />
          )}
        </div>
      </div>

      {/* Controls Bar */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous demo"
            onClick={goPrev}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg)] transition-colors hover:border-[var(--border-hi)]"
          >
            <ChevronLeft size={16} />
          </button>

          <button
            type="button"
            onClick={togglePaused}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 text-[13px] font-medium text-[var(--fg)] transition-colors hover:border-[var(--border-hi)]"
          >
            {paused ? (
              <Play size={13} fill="currentColor" className="text-[var(--accent)]" />
            ) : (
              <Pause size={13} className="text-[var(--accent)]" />
            )}
            <span>{paused ? "Resume" : "Pause"}</span>
          </button>

          <button
            type="button"
            aria-label="Next demo"
            onClick={goNext}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg)] transition-colors hover:border-[var(--border-hi)]"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            playSound("pop");
            onOpenStudio(item);
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 text-[13px] font-semibold text-white shadow-[0_8px_24px_-6px_var(--accent-soft)] transition-opacity hover:opacity-92"
        >
          <Code2 size={14} />
          <span>Open in Studio</span>
        </button>
      </div>
    </div>
  );
}
