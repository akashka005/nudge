"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Minus, Plus } from "lucide-react";
import { playSound } from "./ui-sound";

const PRESETS = [5, 10, 15, 25, 30, 45, 60];

export function DurationPicker() {
  const [index, setIndex] = useState(3); // 25 min default

  const step = (dir: -1 | 1) => {
    setIndex((prev) => {
      const next = Math.max(0, Math.min(PRESETS.length - 1, prev + dir));
      if (next !== prev) playSound("tick");
      return next;
    });
  };

  return (
    <div className="flex flex-col items-center gap-3 select-none">
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label="Decrease duration"
          onClick={() => step(-1)}
          disabled={index === 0}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-neutral-300 transition hover:bg-white/10 hover:text-white disabled:opacity-30"
        >
          <Minus size={14} />
        </button>

        <div className="relative flex h-14 w-36 items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-black/55">
          <div className="pointer-events-none absolute inset-y-0 left-0 w-9 bg-gradient-to-r from-[#0e0e10] to-transparent z-10" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-9 bg-gradient-to-l from-[#0e0e10] to-transparent z-10" />
          <div className="pointer-events-none absolute inset-x-10 inset-y-1.5 rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)]" />

          <motion.div
            className="flex items-center"
            animate={{ x: (3 - index) * 48 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
          >
            {PRESETS.map((val, i) => {
              const active = i === index;
              return (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setIndex(i);
                    playSound("tick");
                  }}
                  className={`w-12 shrink-0 text-center font-mono transition-colors ${
                    active
                      ? "text-base font-semibold text-white"
                      : "text-xs text-neutral-500 hover:text-neutral-300"
                  }`}
                >
                  {val}m
                </button>
              );
            })}
          </motion.div>
        </div>

        <button
          type="button"
          aria-label="Increase duration"
          onClick={() => step(1)}
          disabled={index === PRESETS.length - 1}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/5 text-neutral-300 transition hover:bg-white/10 hover:text-white disabled:opacity-30"
        >
          <Plus size={14} />
        </button>
      </div>

      {/* Tick ruler */}
      <div className="flex items-center gap-1.5" aria-hidden="true">
        {PRESETS.map((val, i) => (
          <span
            key={val}
            className="rounded-full transition-all duration-200"
            style={{
              width: i === index ? 16 : 4,
              height: 4,
              background: i === index ? "var(--accent)" : "rgba(255,255,255,0.18)",
            }}
          />
        ))}
      </div>
    </div>
  );
}
