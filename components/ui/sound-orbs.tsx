"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { playSound, type SoundKind } from "./ui-sound";

type OrbSoundId = Extract<
  SoundKind,
  "glint" | "pop" | "chime" | "clack" | "confirm" | "sparkle"
>;

interface OrbDef {
  id: OrbSoundId;
  label: string;
  gradient: string;
  glow: string;
  accent: string;
  bars: readonly [number, number, number, number, number, number, number];
}

interface RippleInstance {
  key: number;
  orbId: OrbSoundId;
}

const ORBS: readonly OrbDef[] = [
  {
    id: "glint",
    label: "glint",
    gradient:
      "radial-gradient(circle at 32% 28%, color-mix(in srgb, var(--accent) 42%, white), var(--accent) 56%, color-mix(in srgb, var(--accent) 46%, black))",
    glow: "color-mix(in srgb, var(--accent) 48%, transparent)",
    accent: "var(--accent)",
    bars: [0.38, 0.72, 1.0, 0.62, 0.88, 0.52, 0.34],
  },
  {
    id: "pop",
    label: "pop",
    gradient:
      "radial-gradient(circle at 32% 28%, #93c5fd, #1A73F2 58%, #0a2d6b)",
    glow: "rgba(26, 115, 242, 0.46)",
    accent: "#1A73F2",
    bars: [0.46, 0.94, 1.0, 0.84, 0.54, 0.36, 0.28],
  },
  {
    id: "chime",
    label: "chime",
    gradient:
      "radial-gradient(circle at 32% 28%, #86efac, #34C759 58%, #0e5222)",
    glow: "rgba(52, 199, 89, 0.44)",
    accent: "#34C759",
    bars: [0.34, 0.58, 0.82, 1.0, 0.86, 0.66, 0.42],
  },
  {
    id: "clack",
    label: "clack",
    gradient:
      "radial-gradient(circle at 32% 28%, #e9d5ff, #AF52DE 58%, #4d176b)",
    glow: "rgba(175, 82, 222, 0.44)",
    accent: "#AF52DE",
    bars: [0.92, 1.0, 0.56, 0.36, 0.3, 0.24, 0.22],
  },
  {
    id: "confirm",
    label: "confirm",
    gradient:
      "radial-gradient(circle at 32% 28%, #fda4af, #FF3B30 58%, #6e100b)",
    glow: "rgba(255, 59, 48, 0.44)",
    accent: "#FF3B30",
    bars: [0.4, 0.74, 0.52, 0.96, 1.0, 0.64, 0.36],
  },
  {
    id: "sparkle",
    label: "sparkle",
    gradient:
      "radial-gradient(circle at 32% 28%, #fef08a, #F5B800 56%, #784b00)",
    glow: "rgba(245, 184, 0, 0.48)",
    accent: "#F5B800",
    bars: [0.36, 0.68, 0.5, 0.86, 0.72, 1.0, 0.82],
  },
];

const IDLE_BARS: readonly number[] = [0.24, 0.36, 0.52, 0.64, 0.52, 0.36, 0.24];

export function SoundOrbs({ className = "" }: { className?: string }) {
  const [active, setActive] = useState<{ orb: OrbDef; seq: number } | null>(
    null,
  );
  const [isPulsing, setIsPulsing] = useState(false);
  const [ripples, setRipples] = useState<RippleInstance[]>([]);
  const seqRef = useRef(0);
  const pulseTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, []);

  const handlePress = (orb: OrbDef) => {
    playSound(orb.id, true);
    const seq = ++seqRef.current;

    setActive({ orb, seq });
    setIsPulsing(true);
    setRipples((prev) => [...prev.slice(-10), { key: seq, orbId: orb.id }]);

    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
    }
    pulseTimerRef.current = window.setTimeout(() => {
      setIsPulsing(false);
      pulseTimerRef.current = null;
    }, 780);
  };

  const activeBars = active ? active.orb.bars : IDLE_BARS;
  const barColor = active ? active.orb.accent : "var(--accent)";

  return (
    <div className={`flex flex-col items-center gap-4 ${className}`}>
      <div className="flex items-center justify-center gap-2.5 sm:gap-3">
        {ORBS.map((orb) => {
          const orbRipples = ripples.filter((r) => r.orbId === orb.id);
          const isSelected = active?.orb.id === orb.id;

          return (
            <motion.button
              key={orb.id}
              type="button"
              aria-label={`Play ${orb.label} UI sound`}
              title={`${orb.label}.wav`}
              whileHover={{ scale: 1.12, y: -3 }}
              whileTap={{ scale: 0.88 }}
              transition={{ type: "spring", stiffness: 460, damping: 22 }}
              onClick={() => handlePress(orb)}
              className="relative h-9 w-9 rounded-full border border-white/25 focus-visible:outline-none sm:h-10 sm:w-10"
              style={{
                background: orb.gradient,
                boxShadow: isSelected
                  ? `0 8px 26px -3px ${orb.glow}, 0 0 0 2px color-mix(in srgb, ${orb.accent} 40%, transparent), inset 0 1px 3px rgba(255,255,255,0.52)`
                  : `0 6px 20px -4px ${orb.glow}, inset 0 1px 3px rgba(255,255,255,0.45)`,
              }}
            >
              {/* Expanding spring ring ripple */}
              <AnimatePresence>
                {orbRipples.map((ripple) => (
                  <motion.span
                    key={ripple.key}
                    aria-hidden="true"
                    initial={{ scale: 0.92, opacity: 0.88 }}
                    animate={{ scale: 2.05, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{
                      scale: { type: "spring", stiffness: 210, damping: 18 },
                      opacity: { duration: 0.56, ease: "easeOut" },
                    }}
                    onAnimationComplete={() => {
                      setRipples((prev) =>
                        prev.filter((item) => item.key !== ripple.key),
                      );
                    }}
                    className="pointer-events-none absolute inset-0 rounded-full border-2"
                    style={{
                      borderColor: orb.accent,
                      boxShadow: `0 0 14px ${orb.glow}`,
                    }}
                  />
                ))}
              </AnimatePresence>

              {/* Subtle glassy specular highlight */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-[20%] top-[14%] h-[28%] w-[38%] rounded-full bg-white/35 blur-[1px]"
              />
            </motion.button>
          );
        })}
      </div>

      {/* 7-bar reactive mini-visualizer pill */}
      <div
        role="status"
        aria-live="polite"
        className="inline-flex items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)]/90 px-3.5 py-1.5 backdrop-blur-md"
      >
        <div
          aria-hidden="true"
          className="flex h-3.5 items-end gap-[2.5px]"
        >
          {activeBars.map((peak, index) => (
            <motion.span
              key={`${active?.seq ?? 0}-${index}`}
              className="w-[2.5px] origin-bottom rounded-full"
              style={{
                height: "14px",
                backgroundColor: barColor,
                opacity: active ? 0.95 : 0.45,
              }}
              initial={{ scaleY: isPulsing ? 0.22 : peak * 0.45 }}
              animate={
                isPulsing
                  ? {
                      scaleY: [
                        0.22,
                        peak,
                        Math.max(0.24, peak * 0.46),
                        Math.max(0.32, peak * 0.74),
                        0.28,
                      ],
                    }
                  : { scaleY: active ? Math.max(0.22, peak * 0.36) : peak * 0.45 }
              }
              transition={
                isPulsing
                  ? {
                      duration: 0.58,
                      delay: index * 0.028,
                      ease: [0.22, 1, 0.36, 1],
                    }
                  : {
                      type: "spring",
                      stiffness: 320,
                      damping: 24,
                    }
              }
            />
          ))}
        </div>

        <span className="min-w-[82px] text-left font-mono text-[11px] tabular-nums text-[var(--fg-2)]">
          {active ? `${active.orb.label}.wav` : "Press an orb"}
        </span>
      </div>
    </div>
  );
}
