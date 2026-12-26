"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { motion } from "motion/react";
import { Sparkles, Zap } from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useInViewActive,
  useProMotion,
} from "./_shared/motion";

export interface ProParticleTextHeroProps {
  words?: string[];
  activeWord?: string;
  defaultWord?: string;
  onWordChange?: (word: string) => void;
  subtitle?: string;
  targetParticleCount?: number;
  repulsionRadius?: number;
  onShockwave?: (word: string) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

export const DEFAULT_PARTICLE_WORDS: string[] = [
  "NUDGE",
  "FLUID",
  "CRAFT",
  "PRO",
];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  tx: number;
  ty: number;
  size: number;
  alpha: number;
  isAccent: boolean;
  stiffness: number;
  damping: number;
}

interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

interface SampledPoint {
  x: number;
  y: number;
}

/** Deterministic PRNG (Mulberry32) so particle layouts are reproducible and SSR-safe. */
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Rasterizes crisp bold typography onto an offscreen canvas and samples
 * ~700-1000 evenly distributed particle anchor coordinates.
 */
function sampleWordAnchors(
  word: string,
  width: number,
  height: number,
  targetCount: number,
): SampledPoint[] {
  if (typeof document === "undefined" || width < 40 || height < 40) {
    return [];
  }

  const offscreen = document.createElement("canvas");
  offscreen.width = Math.max(1, Math.floor(width));
  offscreen.height = Math.max(1, Math.floor(height));
  const ctx = offscreen.getContext("2d", { willReadFrequently: true });
  if (!ctx) return [];

  const text = word.trim() || "NUDGE";
  const maxTextW = width * 0.84;
  const maxTextH = height * 0.68;

  // Measure at reference size then scale tightly to fit the stage
  const refFontSize = 140;
  const fontFamily =
    '"Inter Variable", Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.font = `900 ${refFontSize}px ${fontFamily}`;
  const measured = ctx.measureText(text);
  const measuredW = Math.max(1, measured.width);

  const fontSize = Math.max(
    28,
    Math.min(maxTextH, (maxTextW / measuredW) * refFontSize),
  );

  ctx.clearRect(0, 0, offscreen.width, offscreen.height);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${Math.round(fontSize)}px ${fontFamily}`;
  ctx.fillText(text, offscreen.width / 2, offscreen.height / 2 + fontSize * 0.03);

  const img = ctx.getImageData(0, 0, offscreen.width, offscreen.height).data;
  const w = offscreen.width;
  const h = offscreen.height;

  // First pass: coarse step estimate based on stage area to stay fast
  const rawStep = Math.max(2, Math.round(Math.sqrt((w * h) / 22000)));
  const candidates: SampledPoint[] = [];

  for (let y = 0; y < h; y += rawStep) {
    const rowOffset = y * w;
    for (let x = 0; x < w; x += rawStep) {
      const alpha = img[(rowOffset + x) * 4 + 3];
      if (alpha > 110) {
        candidates.push({ x, y });
      }
    }
  }

  if (candidates.length === 0) return [];

  // Downsample or keep evenly so final particle count stays in the crisp ~700-1000 range
  const clampedTarget = Math.max(500, Math.min(1050, targetCount));
  if (candidates.length <= clampedTarget) {
    return candidates;
  }

  const sampled: SampledPoint[] = [];
  const stride = candidates.length / clampedTarget;
  for (let i = 0; i < clampedTarget; i++) {
    const idx = Math.min(candidates.length - 1, Math.floor(i * stride));
    sampled.push(candidates[idx]);
  }
  return sampled;
}

function readThemePalette(): {
  fg: string;
  fg2: string;
  accent: string;
  isLight: boolean;
} {
  if (typeof window === "undefined") {
    return { fg: "#ffffff", fg2: "#d4d4d8", accent: "#f75001", isLight: false };
  }
  const style = getComputedStyle(document.documentElement);
  const fg = style.getPropertyValue("--fg").trim() || "#ffffff";
  const fg2 = style.getPropertyValue("--fg-2").trim() || "#d4d4d8";
  const accent = style.getPropertyValue("--accent").trim() || "#f75001";
  const isLight = document.documentElement.dataset.theme === "light";
  return { fg, fg2, accent, isLight };
}

export function ProParticleTextHero({
  words = DEFAULT_PARTICLE_WORDS,
  activeWord,
  defaultWord,
  onWordChange,
  subtitle = "Spring-damped typography particles — sweep pointer to scatter or trigger a shockwave.",
  targetParticleCount = 860,
  repulsionRadius = 88,
  onShockwave,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProParticleTextHeroProps) {
  const uid = useId();
  const { spring, snappy, reduced } = useProMotion();

  const shellRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const countReadoutRef = useRef<HTMLSpanElement | null>(null);

  const isInView = useInViewActive(shellRef, "120px");

  const safeWords = useMemo(
    () => (words.length > 0 ? words : DEFAULT_PARTICLE_WORDS),
    [words],
  );
  const initialWord =
    defaultWord && safeWords.includes(defaultWord) ? defaultWord : safeWords[0];

  const [currentWord, setCurrentWord] = useControllable<string>(
    activeWord,
    initialWord,
    onWordChange,
  );

  // Mutable simulation engine held in a ref to keep 60fps completely off React's render path
  const engineRef = useRef<{
    word: string;
    targetCount: number;
    repulsionRadius: number;
    inView: boolean;
    reduced: boolean;
    width: number;
    height: number;
    dpr: number;
    particles: Particle[];
    rings: ShockwaveRing[];
    pointerX: number;
    pointerY: number;
    pointerActive: boolean;
    theme: { fg: string; fg2: string; accent: string; isLight: boolean };
    retaskWord: ((word: string, snap: boolean) => void) | null;
    triggerPulse: ((x: number, y: number, strength?: number) => void) | null;
    renderStatic: (() => void) | null;
  }>({
    word: currentWord,
    targetCount: targetParticleCount,
    repulsionRadius,
    inView: isInView,
    reduced,
    width: 0,
    height: 0,
    dpr: 1,
    particles: [],
    rings: [],
    pointerX: -9999,
    pointerY: -9999,
    pointerActive: false,
    theme: { fg: "#ffffff", fg2: "#d4d4d8", accent: "#f75001", isLight: false },
    retaskWord: null,
    triggerPulse: null,
    renderStatic: null,
  });

  useEffect(() => {
    const prevWord = engineRef.current.word;
    const prevCount = engineRef.current.targetCount;
    engineRef.current.word = currentWord;
    engineRef.current.targetCount = targetParticleCount;
    engineRef.current.repulsionRadius = repulsionRadius;
    engineRef.current.inView = isInView;
    engineRef.current.reduced = reduced;

    if (prevWord !== currentWord || prevCount !== targetParticleCount) {
      engineRef.current.retaskWord?.(currentWord, reduced);
    } else if (reduced) {
      engineRef.current.renderStatic?.();
    }
  }, [currentWord, targetParticleCount, repulsionRadius, isInView, reduced]);

  useEffect(() => {
    if (state !== "ready") return;
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;
    const engine = engineRef.current;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    engine.theme = readThemePalette();
    let rafId = 0;
    let destroyed = false;

    const assignTargets = (word: string, snap: boolean) => {
      const eng = engineRef.current;
      if (eng.width < 40 || eng.height < 40) return;

      const anchors = sampleWordAnchors(
        word,
        eng.width,
        eng.height,
        eng.targetCount,
      );
      const count = anchors.length;
      if (countReadoutRef.current) {
        countReadoutRef.current.textContent = `${count} particles`;
      }
      if (count === 0) {
        eng.particles = [];
        return;
      }

      const rng = createRng(hashString(word) ^ (count * 2654435761));
      // Deterministic Fisher-Yates shuffle of target anchors for organic morph trails
      const shuffled = anchors.slice();
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = shuffled[i];
        shuffled[i] = shuffled[j];
        shuffled[j] = tmp;
      }

      const existing = eng.particles;
      const next: Particle[] = new Array(count);
      const cx = eng.width / 2;
      const cy = eng.height / 2;
      const baseSize = eng.width < 420 ? 1.55 : eng.width < 760 ? 2.0 : 2.35;

      for (let i = 0; i < count; i++) {
        const target = shuffled[i];
        const prev = existing.length > 0 ? existing[i % existing.length] : null;
        const r1 = rng();
        const r2 = rng();
        const isAccent = r1 < 0.16;

        if (prev && !snap) {
          // Mild outward impulse when morphing so letterforms breathe fluidly
          const angle = Math.atan2(prev.y - cy, prev.x - cx);
          const kick = 1.4 + r2 * 2.2;
          next[i] = {
            x: prev.x,
            y: prev.y,
            vx: prev.vx * 0.5 + Math.cos(angle) * kick,
            vy: prev.vy * 0.5 + Math.sin(angle) * kick,
            tx: target.x,
            ty: target.y,
            size: baseSize * (isAccent ? 1.18 : 0.78 + r2 * 0.52),
            alpha: isAccent ? 0.96 : 0.72 + r2 * 0.26,
            isAccent,
            stiffness: 0.068 + r1 * 0.036,
            damping: 0.79 + r2 * 0.055,
          };
        } else {
          next[i] = {
            x: snap ? target.x : cx + (r1 - 0.5) * eng.width * 0.45,
            y: snap ? target.y : cy + (r2 - 0.5) * eng.height * 0.45,
            vx: 0,
            vy: 0,
            tx: target.x,
            ty: target.y,
            size: baseSize * (isAccent ? 1.18 : 0.78 + r2 * 0.52),
            alpha: isAccent ? 0.96 : 0.72 + r2 * 0.26,
            isAccent,
            stiffness: 0.068 + r1 * 0.036,
            damping: 0.79 + r2 * 0.055,
          };
        }
      }

      eng.particles = next;
    };

    const drawParticles = () => {
      const eng = engineRef.current;
      const { width, height, particles, rings, theme } = eng;
      ctx.clearRect(0, 0, width, height);

      // Draw expanding shockwave rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        ctx.save();
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
        ctx.strokeStyle = theme.accent;
        ctx.globalAlpha = Math.max(0, ring.alpha);
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();
      }

      // Draw crisp circular particles (batched by accent vs ink to minimize state swaps)
      ctx.fillStyle = theme.fg;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (p.isAccent) continue;
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = theme.accent;
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (!p.isAccent) continue;
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const triggerShockwaveAt = (x: number, y: number, strength = 1) => {
      const eng = engineRef.current;
      if (eng.reduced) return;
      const blastRadius = Math.max(150, Math.min(eng.width, eng.height) * 0.78);
      const particles = eng.particles;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const dx = p.x - x;
        const dy = p.y - y;
        const dist = Math.hypot(dx, dy) || 0.001;
        if (dist < blastRadius) {
          const falloff = 1 - dist / blastRadius;
          const force = (11 + falloff * 18) * strength;
          // Radial push plus slight swirl tangent
          const nx = dx / dist;
          const ny = dy / dist;
          p.vx += (nx * force - ny * force * 0.22);
          p.vy += (ny * force + nx * force * 0.22);
        }
      }

      eng.rings.push({
        x,
        y,
        radius: 8,
        maxRadius: blastRadius * 0.85,
        alpha: 0.55,
      });
    };

    const resize = (snap: boolean) => {
      const rect = stage.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width));
      const h = Math.max(1, Math.round(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      engineRef.current.width = w;
      engineRef.current.height = h;
      engineRef.current.dpr = dpr;

      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      assignTargets(engineRef.current.word, snap);
      drawParticles();
    };

    const stepPhysics = () => {
      const eng = engineRef.current;
      const { particles, rings, pointerX, pointerY, pointerActive } = eng;
      const repR = Math.max(48, Math.min(eng.repulsionRadius, eng.width * 0.28));
      const repR2 = repR * repR;

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        // Hooke's law spring pull back to typographic anchor
        p.vx += (p.tx - p.x) * p.stiffness;
        p.vy += (p.ty - p.y) * p.stiffness;

        // Fluid pointer scatter
        if (pointerActive) {
          const dx = p.x - pointerX;
          const dy = p.y - pointerY;
          const dist2 = dx * dx + dy * dy;
          if (dist2 < repR2 && dist2 > 0.01) {
            const dist = Math.sqrt(dist2);
            const norm = 1 - dist / repR;
            const push = norm * norm * 8.4;
            const nx = dx / dist;
            const ny = dy / dist;
            p.vx += nx * push - ny * push * 0.18;
            p.vy += ny * push + nx * push * 0.18;
          }
        }

        p.vx *= p.damping;
        p.vy *= p.damping;
        p.x += p.vx;
        p.y += p.vy;
      }

      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        ring.radius += (ring.maxRadius - ring.radius) * 0.11 + 2.4;
        ring.alpha *= 0.9;
        if (ring.alpha < 0.02 || ring.radius >= ring.maxRadius) {
          rings.splice(i, 1);
        }
      }
    };

    const loop = () => {
      rafId = 0;
      if (destroyed) return;
      const eng = engineRef.current;
      if (!eng.inView || eng.reduced) return;

      stepPhysics();
      drawParticles();
      rafId = window.requestAnimationFrame(loop);
    };

    const ensureLoop = () => {
      if (destroyed) return;
      const eng = engineRef.current;
      if (eng.reduced) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        for (let i = 0; i < eng.particles.length; i++) {
          eng.particles[i].x = eng.particles[i].tx;
          eng.particles[i].y = eng.particles[i].ty;
          eng.particles[i].vx = 0;
          eng.particles[i].vy = 0;
        }
        eng.rings = [];
        drawParticles();
        return;
      }
      if (eng.inView && !rafId) {
        rafId = window.requestAnimationFrame(loop);
      } else if (!eng.inView && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    engineRef.current.retaskWord = (word: string, snap: boolean) => {
      assignTargets(word, snap);
      drawParticles();
      ensureLoop();
    };
    engineRef.current.triggerPulse = (x: number, y: number, strength = 1) => {
      triggerShockwaveAt(x, y, strength);
      ensureLoop();
    };
    engineRef.current.renderStatic = () => {
      ensureLoop();
    };

    resize(true);
    ensureLoop();

    const ro = new ResizeObserver(() => {
      resize(engineRef.current.reduced);
    });
    ro.observe(stage);

    const mo = new MutationObserver(() => {
      engineRef.current.theme = readThemePalette();
      drawParticles();
    });
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    return () => {
      destroyed = true;
      engine.retaskWord = null;
      engine.triggerPulse = null;
      engine.renderStatic = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      mo.disconnect();
    };
  }, [state]);

  // Resume / pause animation cleanly when scrolled in or out of viewport
  useEffect(() => {
    if (state !== "ready") return;
    engineRef.current.renderStatic?.();
  }, [isInView, reduced, state]);

  const handleStagePointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (disabled || reduced) return;
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      engineRef.current.pointerX = e.clientX - rect.left;
      engineRef.current.pointerY = e.clientY - rect.top;
      engineRef.current.pointerActive = true;
    },
    [disabled, reduced],
  );

  const handleStagePointerLeave = useCallback(() => {
    engineRef.current.pointerActive = false;
    engineRef.current.pointerX = -9999;
    engineRef.current.pointerY = -9999;
  }, []);

  const handleStagePointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (disabled) return;
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      engineRef.current.triggerPulse?.(x, y, 1);
      onShockwave?.(currentWord);
    },
    [currentWord, disabled, onShockwave],
  );

  const handleShockwaveButton = useCallback(() => {
    if (disabled) return;
    const eng = engineRef.current;
    eng.triggerPulse?.(eng.width / 2, eng.height / 2, 1.25);
    onShockwave?.(currentWord);
  }, [currentWord, disabled, onShockwave]);

  const handleWordKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (disabled) return;
      const idx = safeWords.indexOf(currentWord);
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        setCurrentWord(safeWords[(idx + 1) % safeWords.length]);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        setCurrentWord(
          safeWords[(idx - 1 + safeWords.length) % safeWords.length],
        );
      }
    },
    [currentWord, disabled, safeWords, setCurrentWord],
  );

  if (state !== "ready") {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Rasterizing typography particle field…"
              : state === "error"
                ? "Particle canvas unavailable"
                : "No words supplied for morph hero"
          }
          detail={
            state === "error"
              ? "Canvas 2D context could not initialize in this environment."
              : state === "empty"
                ? "Provide at least one display word to morph."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  return (
    <ProShell
      className={`@container flex h-full min-h-[270px] max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      <div ref={shellRef} className="flex h-full min-h-[270px] flex-1 flex-col">
        {/* Top Metadata & Shockwave Trigger */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/75 px-3 py-2 @[520px]:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--accent-soft)] text-[var(--accent)]">
              <Sparkles size={12} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-[11.5px] font-semibold tracking-tight text-[var(--fg)]">
                  Kinetic Particle Morph
                </span>
                <span
                  ref={countReadoutRef}
                  className="hidden rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[9.5px] tabular-nums text-[var(--muted)] @[420px]:inline-block"
                >
                  {targetParticleCount} particles
                </span>
              </div>
              <p className="truncate text-[10px] text-[var(--muted)]">
                {subtitle}
              </p>
            </div>
          </div>

          <motion.button
            type="button"
            disabled={disabled || reduced}
            whileHover={disabled || reduced ? undefined : { scale: 1.02 }}
            whileTap={disabled || reduced ? undefined : { scale: 0.95 }}
            transition={snappy}
            onClick={handleShockwaveButton}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-semibold text-[var(--accent)] transition hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Zap size={11} aria-hidden="true" />
            <span>Shockwave</span>
          </motion.button>
        </header>

        {/* Interactive HiDPI Particle Canvas Stage */}
        <div
          ref={stageRef}
          onPointerMove={handleStagePointerMove}
          onPointerLeave={handleStagePointerLeave}
          onPointerDown={handleStagePointerDown}
          role="img"
          aria-label={`Interactive particle typography spelling ${currentWord}`}
          className="dot-grid-bg relative min-h-[156px] flex-1 cursor-crosshair select-none overflow-hidden bg-[var(--canvas)]/60 @[520px]:min-h-[240px] @[820px]:min-h-[300px]"
        >
          {/* Subtle radial focal vignette */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(65% 65% at 50% 50%, var(--accent-soft) 0%, transparent 72%)",
              opacity: 0.35,
            }}
          />

          <canvas
            ref={canvasRef}
            className="block h-full w-full"
          />

          <span className="sr-only">Active morph word: {currentWord}</span>

          {/* Subtle corner affordance */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 bottom-2 rounded-full border border-[var(--border)] bg-[var(--pill-bg)] px-2 py-0.5 font-mono text-[9.5px] text-[var(--muted)] backdrop-blur-sm"
          >
            {reduced ? "Static · Reduced Motion" : "Click to pulse"}
          </div>
        </div>

        {/* Bottom Word Selector Pills */}
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-2)]/75 px-3 py-2 @[520px]:px-4">
          <div
            role="radiogroup"
            aria-label="Choose morph target word"
            onKeyDown={handleWordKeyDown}
            className="inline-flex flex-wrap items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5"
          >
            {safeWords.map((word) => {
              const selected = word === currentWord;
              return (
                <button
                  key={word}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={disabled}
                  onClick={() => setCurrentWord(word)}
                  className={`relative rounded-full px-2.5 py-1 font-mono text-[10.5px] font-semibold tracking-wider transition-colors @[520px]:px-3.5 @[520px]:text-[11px] ${
                    selected
                      ? "text-[var(--accent-fg)]"
                      : "text-[var(--muted)] hover:text-[var(--fg)]"
                  } disabled:cursor-not-allowed`}
                >
                  {selected && (
                    <motion.span
                      layoutId={`${uid}-word-pill`}
                      transition={spring}
                      className="absolute inset-0 rounded-full bg-[var(--accent)] shadow-xs"
                    />
                  )}
                  <span className="relative z-10">{word}</span>
                </button>
              );
            })}
          </div>

          <span className="hidden font-mono text-[10px] text-[var(--muted)] @[480px]:inline">
            Spring k=0.08 · HiDPI Canvas
          </span>
        </footer>
      </div>
    </ProShell>
  );
}

export default ProParticleTextHero;
