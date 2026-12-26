"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
} from "motion/react";
import { ShieldCheck, Sparkles } from "lucide-react";
import {
  FLUID_SPRING,
  ProShell,
  ProStateView,
  useControllable,
  useInViewActive,
  useProMotion,
} from "./_shared/motion";

export type HolographicFinish = "prism" | "obsidian-gold" | "liquid-chrome";

export interface ProHolographicFoilCardProps {
  finish?: HolographicFinish;
  defaultFinish?: HolographicFinish;
  onFinishChange?: (finish: HolographicFinish) => void;
  memberName?: string;
  tierLabel?: string;
  serialNumber?: string;
  issuedYear?: string;
  title?: string;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

interface FinishConfig {
  id: HolographicFinish;
  label: string;
  shortLabel: string;
  swatch: string;
  substrate: string;
  borderColor: string;
  etchColor: string;
  textPrimary: string;
  textSecondary: string;
  badgeBg: string;
  badgeBorder: string;
  chipBorder: string;
  chipFill: string;
  foilStops: string;
  glareCore: string;
  sheenColor: string;
  foilBlend: "color-dodge" | "overlay" | "soft-light";
  foilOpacity: number;
}

const FINISH_CONFIGS: Record<HolographicFinish, FinishConfig> = {
  prism: {
    id: "prism",
    label: "Prism",
    shortLabel: "Prism",
    swatch: "linear-gradient(135deg, #22d3ee, #a855f7, #f97316)",
    substrate:
      "linear-gradient(140deg, #090b16 0%, #121528 45%, #0d1020 78%, #161028 100%)",
    borderColor: "rgba(186, 210, 255, 0.3)",
    etchColor: "rgba(255, 255, 255, 0.085)",
    textPrimary: "#f8fafc",
    textSecondary: "rgba(226, 232, 240, 0.78)",
    badgeBg: "rgba(255, 255, 255, 0.1)",
    badgeBorder: "rgba(255, 255, 255, 0.24)",
    chipBorder: "rgba(224, 242, 254, 0.45)",
    chipFill: "linear-gradient(135deg, rgba(165,243,252,0.3), rgba(192,132,252,0.28), rgba(251,146,60,0.3))",
    foilStops:
      "#22d3ee 0%, #6366f1 18%, #ec4899 36%, #f97316 54%, #facc15 70%, #34d399 86%, #22d3ee 100%",
    glareCore: "rgba(255, 255, 255, 0.44)",
    sheenColor: "rgba(210, 238, 255, 0.28)",
    foilBlend: "color-dodge",
    foilOpacity: 0.46,
  },
  "obsidian-gold": {
    id: "obsidian-gold",
    label: "Obsidian Gold",
    shortLabel: "Gold",
    swatch: "linear-gradient(135deg, #1c1914, #f59e0b, #fef08a)",
    substrate:
      "linear-gradient(142deg, #0b0a08 0%, #171410 48%, #0f0d0a 80%, #1e1810 100%)",
    borderColor: "rgba(251, 191, 36, 0.38)",
    etchColor: "rgba(253, 224, 71, 0.09)",
    textPrimary: "#fef9e7",
    textSecondary: "rgba(253, 230, 138, 0.78)",
    badgeBg: "rgba(245, 158, 11, 0.14)",
    badgeBorder: "rgba(251, 191, 36, 0.36)",
    chipBorder: "rgba(252, 211, 77, 0.55)",
    chipFill: "linear-gradient(135deg, rgba(254,240,138,0.42), rgba(217,119,6,0.36), rgba(253,224,71,0.34))",
    foilStops:
      "#78350f 0%, #d97706 20%, #fde047 38%, #fef9c3 50%, #f59e0b 65%, #92400e 82%, #fcd34d 100%",
    glareCore: "rgba(254, 243, 199, 0.42)",
    sheenColor: "rgba(251, 191, 36, 0.26)",
    foilBlend: "color-dodge",
    foilOpacity: 0.36,
  },
  "liquid-chrome": {
    id: "liquid-chrome",
    label: "Liquid Chrome",
    shortLabel: "Chrome",
    swatch: "linear-gradient(135deg, #cbd5e1, #ffffff, #94a3b8)",
    substrate:
      "linear-gradient(138deg, #d7dde8 0%, #f4f6fa 36%, #c6cfde 64%, #eef2f8 100%)",
    borderColor: "rgba(15, 23, 42, 0.24)",
    etchColor: "rgba(15, 23, 42, 0.09)",
    textPrimary: "#0b0f17",
    textSecondary: "rgba(15, 23, 42, 0.74)",
    badgeBg: "rgba(15, 23, 42, 0.08)",
    badgeBorder: "rgba(15, 23, 42, 0.2)",
    chipBorder: "rgba(15, 23, 42, 0.32)",
    chipFill: "linear-gradient(135deg, rgba(255,255,255,0.8), rgba(148,163,184,0.45), rgba(241,245,249,0.85))",
    foilStops:
      "#e2e8f0 0%, #93c5fd 22%, #ffffff 42%, #c4b5fd 60%, #94a3b8 78%, #f8fafc 100%",
    glareCore: "rgba(255, 255, 255, 0.78)",
    sheenColor: "rgba(255, 255, 255, 0.55)",
    foilBlend: "overlay",
    foilOpacity: 0.62,
  },
};

const FINISH_ORDER: HolographicFinish[] = [
  "prism",
  "obsidian-gold",
  "liquid-chrome",
];

const TILT_SPRING_CONFIG = {
  stiffness: 240,
  damping: 22,
  mass: 0.75,
};

export function ProHolographicFoilCard({
  finish,
  defaultFinish = "prism",
  onFinishChange,
  memberName = "ELENA VANCE",
  tierLabel = "FOUNDING PRO",
  serialNumber = "NDG · 0482 · 9017",
  issuedYear = "EST. 2026",
  title = "Prismatic Foil Pass",
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProHolographicFoilCardProps) {
  const uid = useId();
  const { spring, reduced } = useProMotion();

  const shellRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const readoutRef = useRef<HTMLSpanElement | null>(null);
  const pointerActiveRef = useRef(false);
  const keyboardTiltRef = useRef({ rx: 0, ry: 0 });

  const isInView = useInViewActive(shellRef, "120px");

  const [activeFinish, setActiveFinish] = useControllable<HolographicFinish>(
    finish,
    defaultFinish,
    onFinishChange,
  );

  // Raw motion values updated imperatively at pointer/RAF rate (zero React re-renders)
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rawGlareX = useMotionValue(50);
  const rawGlareY = useMotionValue(35);
  const rawFoilPos = useMotionValue(50);
  const rawFoilAngle = useMotionValue(118);

  const rotateX = useSpring(rawRotateX, TILT_SPRING_CONFIG);
  const rotateY = useSpring(rawRotateY, TILT_SPRING_CONFIG);
  const glareX = useSpring(rawGlareX, FLUID_SPRING);
  const glareY = useSpring(rawGlareY, FLUID_SPRING);
  const foilPos = useSpring(rawFoilPos, FLUID_SPRING);
  const foilAngle = useSpring(rawFoilAngle, FLUID_SPRING);

  const cfg = FINISH_CONFIGS[activeFinish] ?? FINISH_CONFIGS.prism;

  const diffractionBackground = useMotionTemplate`linear-gradient(${foilAngle}deg, ${cfg.foilStops})`;
  const diffractionPosition = useMotionTemplate`${foilPos}% ${glareY}%`;
  const glareBackground = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, ${cfg.glareCore} 0%, ${cfg.sheenColor} 24%, transparent 62%)`;
  const sweepSheenBackground = useMotionTemplate`linear-gradient(${foilAngle}deg, transparent 22%, ${cfg.sheenColor} 48%, rgba(255,255,255,0.02) 56%, transparent 76%)`;

  const updateReadout = useCallback((rx: number, ry: number) => {
    if (readoutRef.current) {
      const sx = rx >= 0 ? `+${rx.toFixed(1)}` : rx.toFixed(1);
      const sy = ry >= 0 ? `+${ry.toFixed(1)}` : ry.toFixed(1);
      readoutRef.current.textContent = `X ${sx}° · Y ${sy}°`;
    }
  }, []);

  const applyTiltNormalized = useCallback(
    (nx: number, ny: number) => {
      const clampedX = Math.max(-1, Math.min(1, nx));
      const clampedY = Math.max(-1, Math.min(1, ny));
      const rx = -clampedY * 13;
      const ry = clampedX * 15;
      rawRotateX.set(rx);
      rawRotateY.set(ry);
      rawGlareX.set(50 + clampedX * 42);
      rawGlareY.set(50 + clampedY * 42);
      rawFoilPos.set(50 + clampedX * 36);
      rawFoilAngle.set(118 + clampedX * 46 - clampedY * 22);
      updateReadout(rx, ry);
    },
    [
      rawFoilAngle,
      rawFoilPos,
      rawGlareX,
      rawGlareY,
      rawRotateX,
      rawRotateY,
      updateReadout,
    ],
  );

  const resetTilt = useCallback(() => {
    keyboardTiltRef.current = { rx: 0, ry: 0 };
    rawRotateX.set(0);
    rawRotateY.set(0);
    rawGlareX.set(50);
    rawGlareY.set(34);
    rawFoilPos.set(50);
    rawFoilAngle.set(118);
    updateReadout(0, 0);
  }, [
    rawFoilAngle,
    rawFoilPos,
    rawGlareX,
    rawGlareY,
    rawRotateX,
    rawRotateY,
    updateReadout,
  ]);

  // Subtle idle light catch when in view and pointer is away (pauses offscreen & under reduced motion)
  useEffect(() => {
    if (state !== "ready" || disabled || reduced || !isInView) {
      if (reduced) resetTilt();
      return;
    }

    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      if (!pointerActiveRef.current) {
        const kb = keyboardTiltRef.current;
        if (kb.rx === 0 && kb.ry === 0) {
          const t = (now - start) * 0.0011;
          const nx = Math.sin(t) * 0.34;
          const ny = Math.cos(t * 0.72) * 0.26;
          applyTiltNormalized(nx, ny);
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [applyTiltNormalized, disabled, isInView, reduced, resetTilt, state]);

  const handleCardPointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (disabled || reduced) return;
      const el = cardRef.current;
      if (!el) return;
      pointerActiveRef.current = true;
      const rect = el.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
      applyTiltNormalized(nx, ny);
    },
    [applyTiltNormalized, disabled, reduced],
  );

  const handleCardPointerLeave = useCallback(() => {
    pointerActiveRef.current = false;
    resetTilt();
  }, [resetTilt]);

  const handleCardKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (disabled || reduced) return;
      const step = 0.28;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        keyboardTiltRef.current.ry = Math.max(
          -1,
          keyboardTiltRef.current.ry - step,
        );
        applyTiltNormalized(
          keyboardTiltRef.current.ry,
          keyboardTiltRef.current.rx,
        );
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        keyboardTiltRef.current.ry = Math.min(
          1,
          keyboardTiltRef.current.ry + step,
        );
        applyTiltNormalized(
          keyboardTiltRef.current.ry,
          keyboardTiltRef.current.rx,
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        keyboardTiltRef.current.rx = Math.max(
          -1,
          keyboardTiltRef.current.rx - step,
        );
        applyTiltNormalized(
          keyboardTiltRef.current.ry,
          keyboardTiltRef.current.rx,
        );
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        keyboardTiltRef.current.rx = Math.min(
          1,
          keyboardTiltRef.current.rx + step,
        );
        applyTiltNormalized(
          keyboardTiltRef.current.ry,
          keyboardTiltRef.current.rx,
        );
      } else if (e.key === "Escape" || e.key === "0") {
        e.preventDefault();
        resetTilt();
      }
    },
    [applyTiltNormalized, disabled, reduced, resetTilt],
  );

  const handleFinishKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (disabled) return;
      const idx = FINISH_ORDER.indexOf(activeFinish);
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        setActiveFinish(FINISH_ORDER[(idx + 1) % FINISH_ORDER.length]);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        setActiveFinish(
          FINISH_ORDER[(idx - 1 + FINISH_ORDER.length) % FINISH_ORDER.length],
        );
      }
    },
    [activeFinish, disabled, setActiveFinish],
  );

  if (state !== "ready") {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Calibrating prismatic diffraction foil…"
              : state === "error"
                ? "Foil credential unavailable"
                : "No membership pass issued"
          }
          detail={
            state === "error"
              ? "Unable to verify serial signature for this foil pass."
              : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  return (
    <ProShell
      className={`@container flex h-full min-h-[300px] max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      <div ref={shellRef} className="flex h-full min-h-[300px] flex-1 flex-col">
        {/* Top Metadata Header */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/75 px-3 py-2 @[520px]:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--accent-soft)] text-[var(--accent)]">
              <Sparkles size={12} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
                {title}
              </h3>
              <p className="truncate text-[10px] text-[var(--muted)]">
                Tilt with pointer or arrow keys to diffract foil
              </p>
            </div>
          </div>

          <span
            ref={readoutRef}
            className="hidden rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[9.5px] tabular-nums text-[var(--muted)] @[400px]:inline-block"
          >
            X +0.0° · Y +0.0°
          </span>
        </header>

        {/* 3D Perspective Stage */}
        <div className="dot-grid-bg relative flex min-h-[200px] flex-1 items-center justify-center overflow-hidden bg-[var(--canvas)]/60 p-4 @[520px]:min-h-[250px] @[520px]:p-6">
          <div
            className="w-full max-w-[300px] @[520px]:max-w-[376px]"
            style={{ perspective: 1100 }}
          >
            <motion.div
              ref={cardRef}
              tabIndex={disabled ? -1 : 0}
              role="group"
              aria-label={`Interactive holographic ${cfg.label} membership card for ${memberName}, serial ${serialNumber}. Use arrow keys to tilt and 0 to reset.`}
              onPointerMove={handleCardPointerMove}
              onPointerLeave={handleCardPointerLeave}
              onKeyDown={handleCardKeyDown}
              style={{
                rotateX: reduced ? 0 : rotateX,
                rotateY: reduced ? 0 : rotateY,
                transformStyle: "preserve-3d",
                background: cfg.substrate,
                borderColor: cfg.borderColor,
              }}
              whileHover={disabled || reduced ? undefined : { scale: 1.02 }}
              className="relative aspect-[1.586/1] w-full overflow-hidden rounded-2xl border p-4 shadow-[0_22px_50px_-18px_rgba(0,0,0,0.65)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] @[520px]:p-5"
            >
              {/* Layer 1: Fine Geometric Micro-Etching Lines */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundImage: `repeating-linear-gradient(125deg, ${cfg.etchColor} 0px, ${cfg.etchColor} 1px, transparent 1px, transparent 6px), repeating-linear-gradient(35deg, ${cfg.etchColor} 0px, ${cfg.etchColor} 1px, transparent 1px, transparent 14px)`,
                }}
              />

              {/* Layer 2: Multi-Angle Prismatic Diffraction Foil */}
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundImage: diffractionBackground,
                  backgroundSize: "240% 240%",
                  backgroundPosition: diffractionPosition,
                  mixBlendMode: cfg.foilBlend,
                  opacity: cfg.foilOpacity,
                }}
              />

              {/* Layer 3: Sweeping Anisotropic Metallic Sheen Band */}
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundImage: sweepSheenBackground,
                  mixBlendMode: "overlay",
                  opacity: 0.85,
                }}
              />

              {/* Layer 4: Moving Specular Hotspot Glare */}
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  backgroundImage: glareBackground,
                }}
              />

              {/* Layer 5: Precision SVG Micro-Reticle & Registration Ticks */}
              <svg
                aria-hidden="true"
                viewBox="0 0 360 226"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <g
                  fill="none"
                  stroke={cfg.etchColor}
                  strokeWidth="1"
                  opacity="0.95"
                >
                  <circle cx="288" cy="112" r="56" strokeDasharray="3 5" />
                  <circle cx="288" cy="112" r="36" />
                  <path d="M288 46 V64 M288 160 V178 M222 112 H240 M336 112 H354" />
                  <path d="M16 14 H28 M16 14 V26" />
                  <path d="M344 14 H332 M344 14 V26" />
                  <path d="M16 212 H28 M16 212 V200" />
                  <path d="M344 212 H332 M344 212 V200" />
                </g>
              </svg>

              {/* Card Foreground Content */}
              <div
                className="relative z-10 flex h-full flex-col justify-between"
                style={{ transform: "translateZ(20px)" }}
              >
                {/* Top Row: Brand & Security Chip */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div
                      className="flex items-center gap-1.5 font-mono text-[10px] font-bold tracking-[0.22em]"
                      style={{ color: cfg.textPrimary }}
                    >
                      <span>NUDGE</span>
                      <span style={{ opacity: 0.45 }}>{"//"}</span>
                      <span>PRO</span>
                    </div>
                    <div
                      className="mt-0.5 font-mono text-[8.5px] tracking-[0.16em]"
                      style={{ color: cfg.textSecondary }}
                    >
                      {cfg.label.toUpperCase()} EDITION
                    </div>
                  </div>

                  {/* Embossed Holographic Chip */}
                  <div
                    aria-hidden="true"
                    className="grid h-7 w-9 grid-cols-3 gap-[2px] rounded-md border p-1"
                    style={{
                      borderColor: cfg.chipBorder,
                      background: cfg.chipFill,
                    }}
                  >
                    <span className="rounded-[1px] border border-current opacity-35" />
                    <span className="col-span-2 rounded-[1px] border border-current opacity-35" />
                    <span className="col-span-2 rounded-[1px] border border-current opacity-35" />
                    <span className="rounded-[1px] border border-current opacity-35" />
                  </div>
                </div>

                {/* Middle Row: Serial Number & Verified Seal */}
                <div className="my-auto flex items-center justify-between gap-2 pt-2">
                  <div
                    className="font-mono text-[12px] font-semibold tracking-[0.18em] tabular-nums @[520px]:text-[14px]"
                    style={{ color: cfg.textPrimary }}
                  >
                    {serialNumber}
                  </div>
                  <span
                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border"
                    style={{
                      borderColor: cfg.badgeBorder,
                      background: cfg.badgeBg,
                      color: cfg.textPrimary,
                    }}
                  >
                    <ShieldCheck size={12} aria-hidden="true" />
                  </span>
                </div>

                {/* Bottom Row: Cardholder & Tier */}
                <div className="flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <div
                      className="font-mono text-[8px] tracking-[0.2em]"
                      style={{ color: cfg.textSecondary }}
                    >
                      MEMBER
                    </div>
                    <div
                      className="truncate text-[11.5px] font-semibold tracking-[0.12em] @[520px]:text-[13px]"
                      style={{ color: cfg.textPrimary }}
                    >
                      {memberName}
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    <span
                      className="rounded-full border px-2 py-0.5 font-mono text-[8.5px] font-semibold tracking-[0.14em]"
                      style={{
                        background: cfg.badgeBg,
                        borderColor: cfg.badgeBorder,
                        color: cfg.textPrimary,
                      }}
                    >
                      {tierLabel}
                    </span>
                    <span
                      className="font-mono text-[8.5px] tracking-[0.14em]"
                      style={{ color: cfg.textSecondary }}
                    >
                      {issuedYear}
                    </span>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Finish Switcher Footer */}
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-2)]/75 px-3 py-2 @[520px]:px-4">
          <div
            role="radiogroup"
            aria-label="Choose holographic foil finish"
            onKeyDown={handleFinishKeyDown}
            className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5"
          >
            {FINISH_ORDER.map((key) => {
              const item = FINISH_CONFIGS[key];
              const selected = key === activeFinish;
              return (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={disabled}
                  onClick={() => setActiveFinish(key)}
                  className={`relative inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-semibold transition-colors @[520px]:px-3 ${
                    selected
                      ? "text-[var(--accent-fg)]"
                      : "text-[var(--muted)] hover:text-[var(--fg)]"
                  } disabled:cursor-not-allowed`}
                >
                  {selected && (
                    <motion.span
                      layoutId={`${uid}-finish-pill`}
                      transition={spring}
                      className="absolute inset-0 rounded-full bg-[var(--accent)]"
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className="relative z-10 h-2.5 w-2.5 rounded-full border border-white/40 shadow-xs"
                    style={{ background: item.swatch }}
                  />
                  <span className="relative z-10 hidden @[430px]:inline">
                    {item.label}
                  </span>
                  <span className="relative z-10 @[430px]:hidden">
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>

          <span className="hidden font-mono text-[9.5px] text-[var(--muted)] @[480px]:inline">
            3D Spring Perspective
          </span>
        </footer>
      </div>
    </ProShell>
  );
}

export default ProHolographicFoilCard;
