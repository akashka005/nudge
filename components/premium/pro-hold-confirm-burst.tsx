"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  Rocket,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useInViewActive,
  useProMotion,
} from "./_shared/motion";

export type HoldConfirmStatus = "idle" | "holding" | "confirmed";

export interface ProHoldConfirmBurstProps {
  label?: string;
  holdingLabel?: string;
  confirmedLabel?: string;
  targetLabel?: string;
  durationMs?: number;
  onConfirm?: () => void;
  onCancel?: (progressAtRelease: number) => void;
  onReset?: () => void;
  title?: string;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  aspect: number;
  angle: number;
  spin: number;
  alpha: number;
  decay: number;
  color: string;
  shape: "ribbon" | "dot" | "diamond";
}

interface BurstRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

const RING_RADIUS = 13;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function readBurstColors(): { colors: string[]; accent: string } {
  if (typeof window === "undefined") {
    return {
      accent: "#f75001",
      colors: ["#f75001", "#10b981", "#f59e0b", "#38bdf8", "#ffffff"],
    };
  }
  const style = getComputedStyle(document.documentElement);
  const accent = style.getPropertyValue("--accent").trim() || "#f75001";
  const fg = style.getPropertyValue("--fg").trim() || "#ffffff";
  return {
    accent,
    colors: [accent, "#10b981", "#fbbf24", "#38bdf8", fg],
  };
}

export function ProHoldConfirmBurst({
  label = "Hold to Deploy to Prod",
  holdingLabel = "Keep holding to confirm…",
  confirmedLabel = "Deployed to Production",
  targetLabel = "prod-us-east-1 · v4.12.0",
  durationMs = 1400,
  onConfirm,
  onCancel,
  onReset,
  title = "Tactile Hold-to-Confirm",
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProHoldConfirmBurstProps) {
  const { spring, snappy, reduced } = useProMotion();

  const shellRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const buttonShellRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const resetButtonRef = useRef<HTMLButtonElement | null>(null);
  const fillBarRef = useRef<HTMLDivElement | null>(null);
  const meterBarRef = useRef<HTMLDivElement | null>(null);
  const ringCircleRef = useRef<SVGCircleElement | null>(null);
  const glowHaloRef = useRef<HTMLDivElement | null>(null);
  const pctLabelRef = useRef<HTMLSpanElement | null>(null);

  const isInView = useInViewActive(shellRef, "120px");

  const [status, setStatus] = useState<HoldConfirmStatus>("idle");
  const [releasedPct, setReleasedPct] = useState<number | null>(null);
  const [confirmCount, setConfirmCount] = useState(0);
  const [ariaPct, setAriaPct] = useState(0);

  const safeDuration = Math.max(450, Math.min(5000, durationMs));

  // Mutable 60fps engine for interruptible progress + rollback + jitter + particle burst
  const engineRef = useRef<{
    progress: number;
    rollbackVel: number;
    holding: boolean;
    confirmed: boolean;
    reduced: boolean;
    inView: boolean;
    durationMs: number;
    jitterPhase: number;
    burstSeed: number;
    lastAriaStep: number;
    width: number;
    height: number;
    particles: BurstParticle[];
    rings: BurstRing[];
    onConfirmRef: (() => void) | undefined;
    ensureLoop: (() => void) | null;
    fireBurst: (() => void) | null;
    applyVisuals: ((p: number) => void) | null;
  }>({
    progress: 0,
    rollbackVel: 0,
    holding: false,
    confirmed: false,
    reduced,
    inView: isInView,
    durationMs: safeDuration,
    jitterPhase: 0,
    burstSeed: 1,
    lastAriaStep: 0,
    width: 0,
    height: 0,
    particles: [],
    rings: [],
    onConfirmRef: onConfirm,
    ensureLoop: null,
    fireBurst: null,
    applyVisuals: null,
  });

  useEffect(() => {
    engineRef.current.reduced = reduced;
    engineRef.current.inView = isInView;
    engineRef.current.durationMs = safeDuration;
    engineRef.current.onConfirmRef = onConfirm;
    engineRef.current.ensureLoop?.();
  }, [isInView, onConfirm, reduced, safeDuration]);

  useEffect(() => {
    if (state !== "ready") return;
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const eng = engineRef.current;
    let rafId = 0;
    let destroyed = false;
    let lastTime = performance.now();

    const applyVisuals = (p: number) => {
      const clamped = Math.max(0, Math.min(1, p));
      const pctStr = `${(clamped * 100).toFixed(2)}%`;

      if (fillBarRef.current) {
        fillBarRef.current.style.transform = `scaleX(${clamped})`;
      }
      if (meterBarRef.current) {
        meterBarRef.current.style.width = pctStr;
      }
      if (ringCircleRef.current) {
        ringCircleRef.current.style.strokeDashoffset = `${
          RING_CIRCUMFERENCE * (1 - clamped)
        }`;
      }
      if (pctLabelRef.current) {
        pctLabelRef.current.textContent = `${Math.round(clamped * 100)}%`;
      }
      if (glowHaloRef.current) {
        glowHaloRef.current.style.opacity =
          clamped > 0.02 ? `${0.16 + clamped * 0.52}` : "0";
      }

      // Escalating micro-haptic jitter between 65% and 100%
      if (buttonShellRef.current) {
        if (eng.holding && clamped >= 0.65 && !eng.reduced) {
          const intensity = (clamped - 0.65) / 0.35; // 0 -> 1
          const amp = 0.7 + intensity * intensity * 2.5;
          const jx =
            Math.sin(eng.jitterPhase * 53) * amp +
            Math.cos(eng.jitterPhase * 89) * amp * 0.45;
          const jy =
            Math.cos(eng.jitterPhase * 67) * amp * 0.75 +
            Math.sin(eng.jitterPhase * 103) * amp * 0.3;
          const rot = Math.sin(eng.jitterPhase * 41) * intensity * 0.65;
          buttonShellRef.current.style.transform = `translate3d(${jx.toFixed(2)}px, ${jy.toFixed(2)}px, 0) rotate(${rot.toFixed(2)}deg)`;
        } else {
          buttonShellRef.current.style.transform = "translate3d(0, 0, 0)";
        }
      }
    };

    const fireBurst = () => {
      if (eng.reduced) return;
      const stageRect = stage.getBoundingClientRect();
      const btnRect = buttonRef.current?.getBoundingClientRect();
      const cx = btnRect
        ? btnRect.left - stageRect.left + btnRect.width * 0.5
        : eng.width * 0.5;
      const cy = btnRect
        ? btnRect.top - stageRect.top + btnRect.height * 0.5
        : eng.height * 0.5;

      const palette = readBurstColors();
      eng.burstSeed += 1;
      const rng = createRng(eng.burstSeed * 1664525 + 1013904223);
      const shapes: Array<BurstParticle["shape"]> = [
        "ribbon",
        "dot",
        "diamond",
      ];

      for (let i = 0; i < 58; i++) {
        const angle =
          (i / 58) * Math.PI * 2 + (rng() - 0.5) * 0.28;
        const speed = 2.6 + rng() * 6.8;
        eng.particles.push({
          x: cx + (rng() - 0.5) * 24,
          y: cy + (rng() - 0.5) * 10,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.35,
          size: 2.5 + rng() * 3.8,
          aspect: 0.42 + rng() * 0.35,
          angle: rng() * Math.PI * 2,
          spin: (rng() - 0.5) * 0.28,
          alpha: 1,
          decay: 0.013 + rng() * 0.014,
          color: palette.colors[i % palette.colors.length],
          shape: shapes[i % shapes.length],
        });
      }

      const maxR = Math.max(120, Math.min(eng.width, eng.height) * 0.72);
      eng.rings.push(
        {
          x: cx,
          y: cy,
          radius: 16,
          maxRadius: maxR,
          alpha: 0.72,
          color: palette.accent,
        },
        {
          x: cx,
          y: cy,
          radius: 8,
          maxRadius: maxR * 0.72,
          alpha: 0.6,
          color: "#10b981",
        },
      );
    };

    const drawParticles = () => {
      ctx.clearRect(0, 0, eng.width, eng.height);

      for (let i = 0; i < eng.rings.length; i++) {
        const ring = eng.rings[i];
        ctx.save();
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
        ctx.strokeStyle = ring.color;
        ctx.globalAlpha = Math.max(0, ring.alpha);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }

      for (let i = 0; i < eng.particles.length; i++) {
        const p = eng.particles[i];
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;

        if (p.shape === "dot") {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.55, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.shape === "diamond") {
          const s = p.size * 0.75;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.lineTo(s * 0.72, 0);
          ctx.lineTo(0, s);
          ctx.lineTo(-s * 0.72, 0);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillRect(
            -p.size,
            -p.size * p.aspect,
            p.size * 2,
            p.size * p.aspect * 2,
          );
        }
        ctx.restore();
      }
    };

    const resize = () => {
      const rect = stage.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      eng.width = w;
      eng.height = h;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawParticles();
    };

    const needsAnimation = () =>
      eng.holding ||
      (!eng.confirmed && eng.progress > 0.0005) ||
      eng.particles.length > 0 ||
      eng.rings.length > 0;

    const tick = (now: number) => {
      rafId = 0;
      if (destroyed) return;
      if (!eng.inView) return;

      const dtMs = Math.min(40, Math.max(4, now - lastTime));
      lastTime = now;
      const dtNorm = dtMs / 16.667;

      // 1. Progress fill vs interruptible spring rollback
      if (eng.holding && !eng.confirmed) {
        eng.rollbackVel = 0;
        eng.jitterPhase += dtMs * 0.001;
        eng.progress = Math.min(1, eng.progress + dtMs / eng.durationMs);

        if (eng.progress >= 1) {
          const hadFocus = document.activeElement === buttonRef.current;
          eng.progress = 1;
          eng.holding = false;
          eng.confirmed = true;
          eng.lastAriaStep = 100;
          applyVisuals(1);
          setAriaPct(100);
          setReleasedPct(null);
          setStatus("confirmed");
          setConfirmCount((c) => c + 1);
          fireBurst();
          eng.onConfirmRef?.();
          if (hadFocus) {
            window.requestAnimationFrame(() => {
              resetButtonRef.current?.focus();
            });
          }
        } else {
          const step = Math.floor((eng.progress * 100) / 25) * 25;
          if (step !== eng.lastAriaStep) {
            eng.lastAriaStep = step;
            setAriaPct(step);
          }
          applyVisuals(eng.progress);
        }
      } else if (!eng.confirmed && eng.progress > 0) {
        // Spring-damped rollback toward 0 (instantly interruptible if pressed again!)
        const stiffness = 0.095;
        const damping = 0.72;
        eng.rollbackVel =
          (eng.rollbackVel - eng.progress * stiffness) * damping;
        eng.progress = Math.max(0, eng.progress + eng.rollbackVel * dtNorm - 0.012 * dtNorm);
        if (eng.progress < 0.002) {
          eng.progress = 0;
          eng.rollbackVel = 0;
        }
        applyVisuals(eng.progress);
      }

      // 2. Radial particle & ring burst simulation
      if (eng.particles.length > 0 || eng.rings.length > 0) {
        for (let i = eng.particles.length - 1; i >= 0; i--) {
          const p = eng.particles[i];
          p.vx *= 0.955;
          p.vy = p.vy * 0.955 + 0.14 * dtNorm;
          p.x += p.vx * dtNorm;
          p.y += p.vy * dtNorm;
          p.angle += p.spin * dtNorm;
          p.alpha -= p.decay * dtNorm;
          if (p.alpha <= 0.015) {
            eng.particles.splice(i, 1);
          }
        }

        for (let i = eng.rings.length - 1; i >= 0; i--) {
          const r = eng.rings[i];
          r.radius += (r.maxRadius - r.radius) * 0.13 * dtNorm + 1.4;
          r.alpha *= 0.89;
          if (r.alpha <= 0.02 || r.radius >= r.maxRadius) {
            eng.rings.splice(i, 1);
          }
        }
        drawParticles();
      } else {
        ctx.clearRect(0, 0, eng.width, eng.height);
      }

      if (needsAnimation() && eng.inView) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const ensureLoop = () => {
      if (destroyed) return;
      if (eng.inView && needsAnimation() && !rafId) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      } else if (!eng.inView && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    eng.ensureLoop = ensureLoop;
    eng.fireBurst = fireBurst;
    eng.applyVisuals = applyVisuals;

    resize();
    applyVisuals(eng.progress);

    const ro = new ResizeObserver(() => resize());
    ro.observe(stage);

    return () => {
      destroyed = true;
      eng.ensureLoop = null;
      eng.fireBurst = null;
      eng.applyVisuals = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [state]);

  const startHold = useCallback(() => {
    const eng = engineRef.current;
    if (disabled || eng.confirmed || eng.holding) return;
    eng.holding = true;
    eng.rollbackVel = 0;
    setReleasedPct(null);
    setStatus("holding");
    eng.ensureLoop?.();
  }, [disabled]);

  const cancelHold = useCallback(() => {
    const eng = engineRef.current;
    if (!eng.holding || eng.confirmed) return;
    eng.holding = false;
    eng.lastAriaStep = 0;
    const pct = Math.round(eng.progress * 100);
    setAriaPct(0);
    setStatus("idle");
    if (pct >= 6 && pct < 100) {
      setReleasedPct(pct);
      onCancel?.(eng.progress);
    }
    eng.ensureLoop?.();
  }, [onCancel]);

  // Safeguard against stuck hold if window loses focus
  useEffect(() => {
    const onWindowBlur = () => cancelHold();
    window.addEventListener("blur", onWindowBlur);
    return () => window.removeEventListener("blur", onWindowBlur);
  }, [cancelHold]);

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      if (disabled || e.button !== 0) return;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic pointer events
      }
      startHold();
    },
    [disabled, startHold],
  );

  const handlePointerUp = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release error
      }
      cancelHold();
    },
    [cancelHold],
  );

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>) => {
      if (disabled) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (!e.repeat) startHold();
      }
    },
    [disabled, startHold],
  );

  const handleKeyUp = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>) => {
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        cancelHold();
      }
    },
    [cancelHold],
  );

  const handleReset = useCallback(() => {
    if (disabled) return;
    const eng = engineRef.current;
    eng.holding = false;
    eng.confirmed = false;
    eng.progress = 0;
    eng.rollbackVel = 0;
    eng.lastAriaStep = 0;
    eng.applyVisuals?.(0);
    setAriaPct(0);
    setReleasedPct(null);
    setStatus("idle");
    onReset?.();
    window.requestAnimationFrame(() => {
      buttonRef.current?.focus();
    });
  }, [disabled, onReset]);

  if (state !== "ready") {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Arming production deployment lock…"
              : state === "error"
                ? "Deployment lock unavailable"
                : "No release target armed"
          }
          detail={
            state === "error"
              ? "Could not verify target cluster credentials."
              : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const isConfirmed = status === "confirmed";
  const isHolding = status === "holding";
  const releaseSha = ["8f3a1d", "c42e9b", "71d0af", "3b9e54"][confirmCount % 4];

  return (
    <ProShell
      className={`@container flex h-full min-h-[290px] max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      <div ref={shellRef} className="flex h-full min-h-[290px] flex-1 flex-col">
        {/* Header Bar */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/75 px-3 py-2 @[520px]:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--accent-soft)] text-[var(--accent)]">
              <ShieldAlert size={12} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
                {title}
              </h3>
              <p className="truncate font-mono text-[9.5px] text-[var(--muted)]">
                {targetLabel}
              </p>
            </div>
          </div>

          <span
            ref={pctLabelRef}
            className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[var(--fg-2)]"
          >
            {isConfirmed ? "100%" : "0%"}
          </span>
        </header>

        {/* Interactive Stage with Radial Particle Burst Canvas Overlay */}
        <div
          ref={stageRef}
          className="dot-grid-bg relative flex min-h-[188px] flex-1 flex-col items-center justify-center overflow-hidden bg-[var(--canvas)]/60 p-4 @[520px]:min-h-[236px] @[520px]:p-6"
        >
          {/* 60fps Radial Spark / Confetti Canvas Layer */}
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-20 h-full w-full"
          />

          <div className="relative z-10 flex w-full max-w-[330px] flex-col items-center gap-3 @[520px]:max-w-[370px]">
            {/* Ambient Pressure Halo */}
            <div
              ref={glowHaloRef}
              aria-hidden="true"
              className="pointer-events-none absolute -inset-4 rounded-3xl blur-2xl transition-opacity duration-150"
              style={{
                opacity: isConfirmed ? 0.34 : 0,
                background: isConfirmed
                  ? "radial-gradient(circle, rgba(16,185,129,0.5) 0%, transparent 70%)"
                  : "radial-gradient(circle, var(--accent-glow) 0%, transparent 72%)",
              }}
            />

            {/* Jitterable Tactile Button Wrapper */}
            <div ref={buttonShellRef} className="relative w-full will-change-transform">
              <button
                ref={buttonRef}
                type="button"
                disabled={disabled || isConfirmed}
                onPointerDown={handlePointerDown}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onLostPointerCapture={cancelHold}
                onKeyDown={handleKeyDown}
                onKeyUp={handleKeyUp}
                onBlur={cancelHold}
                role="button"
                aria-label={
                  isConfirmed
                    ? confirmedLabel
                    : `${label}. Press and hold for ${(safeDuration / 1000).toFixed(1)} seconds, or hold Space or Enter.`
                }
                aria-busy={isHolding}
                className={`group relative flex w-full select-none items-center justify-between gap-3 overflow-hidden rounded-2xl border px-3.5 py-3 text-left transition-colors touch-none @[520px]:px-4 @[520px]:py-3.5 ${
                  isConfirmed
                    ? "border-emerald-500/45 bg-emerald-500/12 text-[var(--fg)]"
                    : "border-[var(--border-hi)] bg-[var(--surface)] text-[var(--fg)] shadow-md hover:border-[var(--accent)]/60 active:scale-[0.99]"
                } disabled:cursor-default`}
              >
                {/* Linear Fill Progress Background */}
                <div
                  ref={fillBarRef}
                  aria-hidden="true"
                  style={{
                    transform: isConfirmed ? "scaleX(1)" : "scaleX(0)",
                    transformOrigin: "left center",
                  }}
                  className={`pointer-events-none absolute inset-0 ${
                    isConfirmed
                      ? "bg-emerald-500/14"
                      : "bg-gradient-to-r from-[var(--accent)]/24 via-[var(--accent)]/34 to-[var(--accent)]/55"
                  }`}
                />

                {/* Left Circular SVG Progress Ring + Icon */}
                <div className="relative z-10 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-2)]">
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 32 32"
                    className="absolute inset-0 h-full w-full -rotate-90"
                  >
                    <circle
                      cx="16"
                      cy="16"
                      r={RING_RADIUS}
                      fill="none"
                      stroke="var(--border)"
                      strokeWidth="2.2"
                    />
                    <circle
                      ref={ringCircleRef}
                      cx="16"
                      cy="16"
                      r={RING_RADIUS}
                      fill="none"
                      stroke={isConfirmed ? "#10b981" : "var(--accent)"}
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeDasharray={RING_CIRCUMFERENCE}
                      strokeDashoffset={isConfirmed ? 0 : RING_CIRCUMFERENCE}
                    />
                  </svg>

                  <span
                    className={`relative z-10 flex items-center justify-center ${
                      isConfirmed
                        ? "text-emerald-400 [[data-theme=light]_&]:text-emerald-700"
                        : "text-[var(--accent)]"
                    }`}
                  >
                    {isConfirmed ? (
                      <Check size={14} aria-hidden="true" />
                    ) : (
                      <Rocket
                        size={14}
                        aria-hidden="true"
                        className={isHolding ? "scale-110 transition-transform" : ""}
                      />
                    )}
                  </span>
                </div>

                {/* Center Label Stack */}
                <div className="relative z-10 min-w-0 flex-1">
                  <div className="truncate text-[12.5px] font-semibold tracking-tight text-[var(--fg)] @[520px]:text-[13.5px]">
                    {isConfirmed
                      ? confirmedLabel
                      : isHolding
                        ? holdingLabel
                        : label}
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[9.5px] text-[var(--muted)]">
                    {isConfirmed
                      ? `SHA ${releaseSha} · 34 Edge POPs synced`
                      : `Hold ${(safeDuration / 1000).toFixed(1)}s · Mouse, Touch, or Space`}
                  </div>
                </div>

                {/* Right State Cue */}
                <span
                  aria-hidden="true"
                  className={`relative z-10 shrink-0 rounded-full border px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider ${
                    isConfirmed
                      ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-400 [[data-theme=light]_&]:text-emerald-700"
                      : isHolding
                        ? "border-[var(--accent)]/50 bg-[var(--accent)] text-[var(--accent-fg)]"
                        : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--muted)]"
                  }`}
                >
                  {isConfirmed ? "Live" : isHolding ? "Armed" : "Hold"}
                </span>

                {/* Bottom Hairline Linear Progress Rail */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] bg-[var(--surface-3)]/70"
                >
                  <div
                    ref={meterBarRef}
                    style={{ width: isConfirmed ? "100%" : "0%" }}
                    className={`h-full ${
                      isConfirmed ? "bg-emerald-500" : "bg-[var(--accent)]"
                    }`}
                  />
                </div>
              </button>
            </div>

            {/* Live Progressbar & Feedback Strip */}
            <div
              role="progressbar"
              aria-label="Hold confirmation progress"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={isConfirmed ? 100 : ariaPct}
              className="sr-only"
            />

            <div className="flex min-h-[28px] w-full items-center justify-center">
              <AnimatePresence mode="wait">
                {isConfirmed ? (
                  <motion.div
                    key="confirmed-actions"
                    initial={reduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={spring}
                    className="flex items-center gap-2"
                  >
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-medium text-emerald-400 [[data-theme=light]_&]:text-emerald-700">
                      <Sparkles size={10} aria-hidden="true" />
                      Release verified
                    </span>
                    <motion.button
                      ref={resetButtonRef}
                      type="button"
                      disabled={disabled}
                      whileTap={reduced ? undefined : { scale: 0.94 }}
                      transition={snappy}
                      onClick={handleReset}
                      className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hi)] bg-[var(--surface)] px-3 py-1 text-[10.5px] font-semibold text-[var(--fg)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-not-allowed"
                    >
                      <RotateCcw size={10} aria-hidden="true" />
                      <span>Reset</span>
                    </motion.button>
                  </motion.div>
                ) : releasedPct !== null ? (
                  <motion.span
                    key={`released-${releasedPct}`}
                    initial={reduced ? { opacity: 1 } : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={spring}
                    role="status"
                    aria-live="polite"
                    className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 font-mono text-[10px] text-[var(--muted)]"
                  >
                    Released at {releasedPct}% — spring rolled back
                  </motion.span>
                ) : (
                  <motion.span
                    key="hint"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="font-mono text-[9.5px] text-[var(--muted)]"
                  >
                    {isHolding
                      ? "Micro-haptic pressure ramps past 65%"
                      : "Release early anytime to test spring rollback"}
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>

        {/* Footer Telemetry */}
        <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-2)]/75 px-3 py-2 font-mono text-[9.5px] text-[var(--muted)] @[520px]:px-4">
          <span>Interruptible Spring Rollback</span>
          <span>
            {reduced ? "Reduced Motion Safe" : "60fps Radial Spark Burst"}
          </span>
        </footer>
      </div>
    </ProShell>
  );
}

export default ProHoldConfirmBurst;
