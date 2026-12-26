"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { motion } from "motion/react";
import { Pause, PenTool, Play, Sparkles } from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useInViewActive,
  useProMotion,
} from "./_shared/motion";

export type InkPaletteId = "ember" | "cobalt" | "graphite";

export interface ProFluidInkCursorProps {
  palette?: InkPaletteId;
  defaultPalette?: InkPaletteId;
  onPaletteChange?: (palette: InkPaletteId) => void;
  autoOrbit?: boolean;
  defaultAutoOrbit?: boolean;
  onAutoOrbitChange?: (active: boolean) => void;
  nodeCount?: number;
  title?: string;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

interface PaletteSpec {
  id: InkPaletteId;
  label: string;
  swatch: string;
  darkPrimary: string;
  darkCore: string;
  darkGlow: string;
  darkSpark: string;
  lightPrimary: string;
  lightCore: string;
  lightGlow: string;
  lightSpark: string;
}

const INK_PALETTES: Record<InkPaletteId, PaletteSpec> = {
  ember: {
    id: "ember",
    label: "Ember",
    swatch: "linear-gradient(135deg, #f75001, #fbbf24)",
    darkPrimary: "#f75001",
    darkCore: "#fde68a",
    darkGlow: "rgba(247, 80, 1, 0.34)",
    darkSpark: "#fb923c",
    lightPrimary: "#dc4300",
    lightCore: "#ffb347",
    lightGlow: "rgba(247, 80, 1, 0.22)",
    lightSpark: "#f97316",
  },
  cobalt: {
    id: "cobalt",
    label: "Cobalt",
    swatch: "linear-gradient(135deg, #2563eb, #38bdf8)",
    darkPrimary: "#3b82f6",
    darkCore: "#bae6fd",
    darkGlow: "rgba(56, 189, 248, 0.32)",
    darkSpark: "#38bdf8",
    lightPrimary: "#1d4ed8",
    lightCore: "#60a5fa",
    lightGlow: "rgba(37, 99, 235, 0.2)",
    lightSpark: "#0284c7",
  },
  graphite: {
    id: "graphite",
    label: "Graphite",
    swatch: "linear-gradient(135deg, #18181b, #a1a1aa)",
    darkPrimary: "#e4e4e7",
    darkCore: "#ffffff",
    darkGlow: "rgba(228, 228, 231, 0.22)",
    darkSpark: "#a1a1aa",
    lightPrimary: "#18181b",
    lightCore: "#71717a",
    lightGlow: "rgba(24, 24, 27, 0.16)",
    lightSpark: "#52525b",
  },
};

const PALETTE_ORDER: InkPaletteId[] = ["ember", "cobalt", "graphite"];

interface TrailNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  width: number;
}

interface InkDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
  decay: number;
  isSpark: boolean;
}

interface InkRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function isLightDocument(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset.theme === "light";
}

function computeLissajous(
  t: number,
  width: number,
  height: number,
): { x: number; y: number } {
  const cx = width * 0.5;
  const cy = height * 0.5;
  const rx = width * 0.34;
  const ry = height * 0.3;
  return {
    x: cx + Math.sin(t * 1.15) * rx,
    y: cy + Math.sin(t * 2.3 + 0.35) * ry,
  };
}

function drawBezierRibbon(
  ctx: CanvasRenderingContext2D,
  nodes: TrailNode[],
  primaryColor: string,
  coreColor: string,
  glowColor: string,
  isLight: boolean,
) {
  const n = nodes.length;
  if (n < 3) return;

  const leftX: number[] = new Array(n);
  const leftY: number[] = new Array(n);
  const rightX: number[] = new Array(n);
  const rightY: number[] = new Array(n);

  for (let i = 0; i < n; i++) {
    const prev = nodes[Math.max(0, i - 1)];
    const next = nodes[Math.min(n - 1, i + 1)];
    let tx = next.x - prev.x;
    let ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;

    // Perpendicular normal
    const nx = -ty;
    const ny = tx;

    // Taper smoothly at leading nib AND organic tail
    const progress = i / (n - 1);
    const tailTaper = Math.pow(1 - progress, 1.35);
    const headTaper = i === 0 ? 0.32 : i === 1 ? 0.78 : 1;
    const halfW = Math.max(0.45, nodes[i].width * tailTaper * headTaper);

    leftX[i] = nodes[i].x + nx * halfW;
    leftY[i] = nodes[i].y + ny * halfW;
    rightX[i] = nodes[i].x - nx * halfW;
    rightY[i] = nodes[i].y - ny * halfW;
  }

  // Smooth filled quadratic-Bezier ribbon silhouette
  ctx.save();
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = isLight ? 10 : 18;
  ctx.fillStyle = primaryColor;

  ctx.beginPath();
  ctx.moveTo(nodes[0].x, nodes[0].y);
  for (let i = 1; i < n - 1; i++) {
    const mx = (leftX[i] + leftX[i + 1]) * 0.5;
    const my = (leftY[i] + leftY[i + 1]) * 0.5;
    ctx.quadraticCurveTo(leftX[i], leftY[i], mx, my);
  }
  ctx.lineTo(nodes[n - 1].x, nodes[n - 1].y);
  for (let i = n - 2; i >= 1; i--) {
    const mx = (rightX[i] + rightX[i - 1]) * 0.5;
    const my = (rightY[i] + rightY[i - 1]) * 0.5;
    ctx.quadraticCurveTo(rightX[i], rightY[i], mx, my);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Luminous calligraphy inner highlight spine
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(nodes[0].x, nodes[0].y);
  const coreLimit = Math.max(3, Math.floor(n * 0.68));
  for (let i = 1; i < coreLimit - 1; i++) {
    const mx = (nodes[i].x + nodes[i + 1].x) * 0.5;
    const my = (nodes[i].y + nodes[i + 1].y) * 0.5;
    ctx.quadraticCurveTo(nodes[i].x, nodes[i].y, mx, my);
  }
  ctx.strokeStyle = coreColor;
  ctx.globalAlpha = isLight ? 0.45 : 0.72;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(1.2, nodes[1].width * 0.28);
  ctx.stroke();
  ctx.restore();

  // Crisp leading nib bead
  ctx.save();
  ctx.beginPath();
  ctx.arc(nodes[0].x, nodes[0].y, Math.max(2.1, nodes[0].width * 0.32), 0, Math.PI * 2);
  ctx.fillStyle = coreColor;
  ctx.fill();
  ctx.restore();
}

export function ProFluidInkCursor({
  palette,
  defaultPalette = "ember",
  onPaletteChange,
  autoOrbit,
  defaultAutoOrbit = true,
  onAutoOrbitChange,
  nodeCount = 26,
  title = "Fluid Velocity Ink",
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProFluidInkCursorProps) {
  const uid = useId();
  const { spring, snappy, reduced } = useProMotion();

  const shellRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const velocityReadoutRef = useRef<HTMLSpanElement | null>(null);

  const isInView = useInViewActive(shellRef, "120px");

  const [activePalette, setActivePalette] = useControllable<InkPaletteId>(
    palette,
    defaultPalette,
    onPaletteChange,
  );
  const [orbitEnabled, setOrbitEnabled] = useControllable<boolean>(
    autoOrbit,
    defaultAutoOrbit,
    onAutoOrbitChange,
  );

  const clampedNodeCount = Math.max(12, Math.min(44, Math.round(nodeCount)));

  const engineRef = useRef<{
    palette: InkPaletteId;
    orbit: boolean;
    inView: boolean;
    reduced: boolean;
    disabled: boolean;
    isLight: boolean;
    nodeCount: number;
    width: number;
    height: number;
    pointerX: number;
    pointerY: number;
    pointerActive: boolean;
    lastPointerTime: number;
    smoothedSpeed: number;
    orbitPhase: number;
    burstSeed: number;
    nodes: TrailNode[];
    droplets: InkDroplet[];
    ripples: InkRipple[];
    spawnBurst: ((x: number, y: number) => void) | null;
    syncLoop: (() => void) | null;
  }>({
    palette: activePalette,
    orbit: orbitEnabled,
    inView: isInView,
    reduced,
    disabled,
    isLight: false,
    nodeCount: clampedNodeCount,
    width: 0,
    height: 0,
    pointerX: 0,
    pointerY: 0,
    pointerActive: false,
    lastPointerTime: 0,
    smoothedSpeed: 0,
    orbitPhase: 0.4,
    burstSeed: 1,
    nodes: [],
    droplets: [],
    ripples: [],
    spawnBurst: null,
    syncLoop: null,
  });

  useEffect(() => {
    engineRef.current.palette = activePalette;
    engineRef.current.orbit = orbitEnabled;
    engineRef.current.inView = isInView;
    engineRef.current.reduced = reduced;
    engineRef.current.disabled = disabled;
    engineRef.current.nodeCount = clampedNodeCount;
    engineRef.current.syncLoop?.();
  }, [
    activePalette,
    clampedNodeCount,
    disabled,
    isInView,
    orbitEnabled,
    reduced,
  ]);

  useEffect(() => {
    if (state !== "ready") return;
    const canvas = canvasRef.current;
    const stage = stageRef.current;
    if (!canvas || !stage) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const eng = engineRef.current;
    eng.isLight = isLightDocument();

    let rafId = 0;
    let destroyed = false;
    let lastFrameTime = performance.now();

    const initNodes = () => {
      const count = eng.nodeCount;
      const nodes: TrailNode[] = new Array(count);
      for (let i = 0; i < count; i++) {
        const pt = computeLissajous(
          eng.orbitPhase - i * 0.055,
          eng.width,
          eng.height,
        );
        nodes[i] = {
          x: pt.x,
          y: pt.y,
          vx: 0,
          vy: 0,
          width: 4.5 + Math.sin((1 - i / count) * Math.PI) * 5.2,
        };
      }
      eng.nodes = nodes;
    };

    const drawStaticReduced = () => {
      const { width, height, isLight } = eng;
      if (width < 20 || height < 20) return;
      ctx.clearRect(0, 0, width, height);

      const spec = INK_PALETTES[eng.palette] ?? INK_PALETTES.ember;
      const primary = isLight ? spec.lightPrimary : spec.darkPrimary;
      const core = isLight ? spec.lightCore : spec.darkCore;
      const glow = isLight ? spec.lightGlow : spec.darkGlow;
      const spark = isLight ? spec.lightSpark : spec.darkSpark;

      const count = eng.nodeCount;
      const staticNodes: TrailNode[] = new Array(count);
      for (let i = 0; i < count; i++) {
        const pt = computeLissajous(1.85 - i * 0.08, width, height);
        staticNodes[i] = {
          x: pt.x,
          y: pt.y,
          vx: 0,
          vy: 0,
          width: 5.5 + Math.sin((1 - i / count) * Math.PI) * 5.5,
        };
      }

      drawBezierRibbon(ctx, staticNodes, primary, core, glow, isLight);

      // Subtle static accent droplets
      const head = staticNodes[0];
      const rng = createRng(90421);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + 0.35;
        const dist = 16 + rng() * 24;
        const r = 1.6 + rng() * 2.2;
        ctx.beginPath();
        ctx.arc(
          head.x + Math.cos(a) * dist,
          head.y + Math.sin(a) * dist,
          r,
          0,
          Math.PI * 2,
        );
        ctx.fillStyle = i % 2 === 0 ? primary : spark;
        ctx.globalAlpha = 0.65;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const drawScene = () => {
      const { width, height, nodes, droplets, ripples, isLight } = eng;
      ctx.clearRect(0, 0, width, height);

      const spec = INK_PALETTES[eng.palette] ?? INK_PALETTES.ember;
      const primary = isLight ? spec.lightPrimary : spec.darkPrimary;
      const core = isLight ? spec.lightCore : spec.darkCore;
      const glow = isLight ? spec.lightGlow : spec.darkGlow;
      const spark = isLight ? spec.lightSpark : spec.darkSpark;

      // Expanding click ink ripples
      for (let i = 0; i < ripples.length; i++) {
        const rip = ripples[i];
        ctx.save();
        ctx.beginPath();
        ctx.arc(rip.x, rip.y, rip.radius, 0, Math.PI * 2);
        ctx.strokeStyle = primary;
        ctx.globalAlpha = Math.max(0, rip.alpha);
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();
      }

      // Main spring-chain calligraphy ribbon
      drawBezierRibbon(ctx, nodes, primary, core, glow, isLight);

      // Ink & spark droplets
      for (let i = 0; i < droplets.length; i++) {
        const d = droplets[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, d.alpha);
        ctx.fillStyle = d.isSpark ? core : spark;
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    const spawnBurstAt = (x: number, y: number) => {
      if (eng.reduced) return;
      eng.burstSeed += 1;
      const rng = createRng((eng.burstSeed * 2654435761) ^ Math.round(x * 31 + y * 17));
      const count = 16;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + (rng() - 0.5) * 0.45;
        const speed = 2.1 + rng() * 5.2;
        eng.droplets.push({
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.6,
          radius: 1.5 + rng() * 3.1,
          alpha: 0.95,
          decay: 0.018 + rng() * 0.016,
          isSpark: rng() < 0.36,
        });
      }
      eng.ripples.push({
        x,
        y,
        radius: 6,
        maxRadius: Math.min(72, Math.max(44, eng.width * 0.14)),
        alpha: 0.55,
      });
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

      if (eng.nodes.length !== eng.nodeCount) {
        initNodes();
      } else {
        // Keep nodes centered inside resized bounds
        for (let i = 0; i < eng.nodes.length; i++) {
          eng.nodes[i].x = Math.max(8, Math.min(w - 8, eng.nodes[i].x));
          eng.nodes[i].y = Math.max(8, Math.min(h - 8, eng.nodes[i].y));
        }
      }

      if (eng.reduced) {
        drawStaticReduced();
      } else {
        drawScene();
      }
    };

    const step = (now: number) => {
      rafId = 0;
      if (destroyed) return;
      if (!eng.inView || eng.reduced) return;

      const dt = Math.min(0.036, Math.max(0.008, (now - lastFrameTime) / 1000));
      lastFrameTime = now;
      const dtNorm = dt * 60;

      if (eng.nodes.length !== eng.nodeCount) {
        initNodes();
      }

      const nodes = eng.nodes;
      const head = nodes[0];

      // Choose active steering target: pointer or graceful Auto Orbit Lissajous curve
      let targetX = head.x;
      let targetY = head.y;
      const pointerStale = now - eng.lastPointerTime > 1200;

      if (eng.pointerActive && !eng.disabled) {
        targetX = eng.pointerX;
        targetY = eng.pointerY;
      } else if (eng.orbit && (!eng.pointerActive || pointerStale)) {
        eng.orbitPhase += dt * 1.45;
        const pt = computeLissajous(eng.orbitPhase, eng.width, eng.height);
        targetX = pt.x;
        targetY = pt.y;
      }

      // Spring head toward target
      const prevHx = head.x;
      const prevHy = head.y;
      head.vx = (head.vx + (targetX - head.x) * 0.28) * 0.56;
      head.vy = (head.vy + (targetY - head.y) * 0.28) * 0.56;
      head.x += head.vx * dtNorm;
      head.y += head.vy * dtNorm;

      const instantSpeed = Math.hypot(head.x - prevHx, head.y - prevHy) / Math.max(0.2, dtNorm);
      eng.smoothedSpeed += (instantSpeed - eng.smoothedSpeed) * 0.16;

      // Dynamic calligraphy nib thickness driven by velocity
      const targetWidth = Math.max(
        3.2,
        Math.min(18.5, 4.0 + eng.smoothedSpeed * 0.72),
      );
      head.width += (targetWidth - head.width) * 0.24;

      // Spring-chain trail propagation
      for (let i = 1; i < nodes.length; i++) {
        const leader = nodes[i - 1];
        const cur = nodes[i];
        const dx = leader.x - cur.x;
        const dy = leader.y - cur.y;
        cur.vx = (cur.vx + dx * 0.44) * 0.48;
        cur.vy = (cur.vy + dy * 0.44) * 0.48;
        cur.x += cur.vx * dtNorm;
        cur.y += cur.vy * dtNorm;
        cur.width += (leader.width * 0.965 - cur.width) * 0.34;
      }

      // Update ink droplets
      for (let i = eng.droplets.length - 1; i >= 0; i--) {
        const d = eng.droplets[i];
        d.vx *= 0.93;
        d.vy = d.vy * 0.93 + 0.085 * dtNorm;
        d.x += d.vx * dtNorm;
        d.y += d.vy * dtNorm;
        d.alpha -= d.decay * dtNorm;
        d.radius *= 0.992;
        if (d.alpha <= 0.02 || d.radius <= 0.3) {
          eng.droplets.splice(i, 1);
        }
      }

      // Update click ripples
      for (let i = eng.ripples.length - 1; i >= 0; i--) {
        const r = eng.ripples[i];
        r.radius += (r.maxRadius - r.radius) * 0.13 * dtNorm + 0.8;
        r.alpha *= 0.91;
        if (r.alpha <= 0.02 || r.radius >= r.maxRadius) {
          eng.ripples.splice(i, 1);
        }
      }

      if (velocityReadoutRef.current) {
        const pxPerSec = Math.round(eng.smoothedSpeed * 60);
        velocityReadoutRef.current.textContent = `${pxPerSec} px/s`;
      }

      drawScene();
      rafId = window.requestAnimationFrame(step);
    };

    const syncLoop = () => {
      if (destroyed) return;
      if (eng.reduced) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        drawStaticReduced();
        return;
      }
      if (eng.inView && !rafId) {
        lastFrameTime = performance.now();
        rafId = window.requestAnimationFrame(step);
      } else if (!eng.inView && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    eng.spawnBurst = (x: number, y: number) => {
      spawnBurstAt(x, y);
      syncLoop();
    };
    eng.syncLoop = syncLoop;

    resize();
    syncLoop();

    const ro = new ResizeObserver(() => resize());
    ro.observe(stage);

    const mo = new MutationObserver(() => {
      eng.isLight = isLightDocument();
      if (eng.reduced) drawStaticReduced();
    });
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    return () => {
      destroyed = true;
      eng.spawnBurst = null;
      eng.syncLoop = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      mo.disconnect();
    };
  }, [state]);

  const handleStagePointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (disabled || reduced) return;
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      engineRef.current.pointerX = e.clientX - rect.left;
      engineRef.current.pointerY = e.clientY - rect.top;
      engineRef.current.pointerActive = true;
      engineRef.current.lastPointerTime = performance.now();
    },
    [disabled, reduced],
  );

  const handleStagePointerLeave = useCallback(() => {
    engineRef.current.pointerActive = false;
  }, []);

  const handleStagePointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (disabled || reduced) return;
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      engineRef.current.pointerX = x;
      engineRef.current.pointerY = y;
      engineRef.current.pointerActive = true;
      engineRef.current.lastPointerTime = performance.now();
      engineRef.current.spawnBurst?.(x, y);
    },
    [disabled, reduced],
  );

  const handleStageKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (disabled || reduced) return;
      if (e.key === " " || e.key === "Enter") {
        e.preventDefault();
        const head = engineRef.current.nodes[0];
        const bx = head ? head.x : engineRef.current.width * 0.5;
        const by = head ? head.y : engineRef.current.height * 0.5;
        engineRef.current.spawnBurst?.(bx, by);
      }
    },
    [disabled, reduced],
  );

  const handlePaletteKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (disabled) return;
      const idx = PALETTE_ORDER.indexOf(activePalette);
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        setActivePalette(PALETTE_ORDER[(idx + 1) % PALETTE_ORDER.length]);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        setActivePalette(
          PALETTE_ORDER[
            (idx - 1 + PALETTE_ORDER.length) % PALETTE_ORDER.length
          ],
        );
      }
    },
    [activePalette, disabled, setActivePalette],
  );

  const triggerCenterBurst = useCallback(() => {
    if (disabled || reduced) return;
    const head = engineRef.current.nodes[0];
    const bx = head ? head.x : engineRef.current.width * 0.5;
    const by = head ? head.y : engineRef.current.height * 0.5;
    engineRef.current.spawnBurst?.(bx, by);
  }, [disabled, reduced]);

  if (state !== "ready") {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Initializing fluid ink spring chain…"
              : state === "error"
                ? "Ink canvas renderer failed"
                : "Ink canvas inactive"
          }
          detail={
            state === "error"
              ? "Canvas 2D surface could not be created."
              : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  return (
    <ProShell
      className={`@container flex h-full min-h-[280px] max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      <div ref={shellRef} className="flex h-full min-h-[280px] flex-1 flex-col">
        {/* Header Bar */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/75 px-3 py-2 @[520px]:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--accent-soft)] text-[var(--accent)]">
              <PenTool size={12} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
                  {title}
                </h3>
                <span
                  ref={velocityReadoutRef}
                  className="hidden rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[9.5px] tabular-nums text-[var(--muted)] @[420px]:inline-block"
                >
                  0 px/s
                </span>
              </div>
              <p className="truncate text-[10px] text-[var(--muted)]">
                Sweep pointer for velocity ribbon · click for ink burst
              </p>
            </div>
          </div>

          <motion.button
            type="button"
            disabled={disabled || reduced}
            aria-pressed={orbitEnabled}
            whileTap={disabled || reduced ? undefined : { scale: 0.94 }}
            transition={snappy}
            onClick={() => setOrbitEnabled((prev) => !prev)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${
              orbitEnabled
                ? "border-[var(--accent)]/40 bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-2)] hover:border-[var(--border-hi)]"
            }`}
          >
            {orbitEnabled ? (
              <Pause size={10} aria-hidden="true" />
            ) : (
              <Play size={10} aria-hidden="true" />
            )}
            <span>Auto Orbit</span>
          </motion.button>
        </header>

        {/* HiDPI Fluid Bezier Canvas Stage */}
        <div
          ref={stageRef}
          tabIndex={disabled ? -1 : 0}
          role="application"
          aria-label={`Fluid ink ribbon canvas using ${INK_PALETTES[activePalette].label} palette. Move pointer to draw or press Space for an ink droplet burst.`}
          onPointerMove={handleStagePointerMove}
          onPointerLeave={handleStagePointerLeave}
          onPointerDown={handleStagePointerDown}
          onKeyDown={handleStageKeyDown}
          className="dot-grid-bg relative min-h-[168px] flex-1 cursor-crosshair select-none overflow-hidden bg-[var(--canvas)]/60 outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-inset @[520px]:min-h-[240px]"
        >
          <canvas ref={canvasRef} className="block h-full w-full" />

          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 bottom-2 rounded-full border border-[var(--border)] bg-[var(--pill-bg)] px-2 py-0.5 font-mono text-[9.5px] text-[var(--muted)] backdrop-blur-sm"
          >
            {reduced
              ? "Static · Reduced Motion"
              : orbitEnabled
                ? "Lissajous Orbit · Hover to steer"
                : "Freehand Ink · Click to burst"}
          </div>
        </div>

        {/* Palette Switcher & Burst Footer */}
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-2)]/75 px-3 py-2 @[520px]:px-4">
          <div
            role="radiogroup"
            aria-label="Choose ink palette"
            onKeyDown={handlePaletteKeyDown}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5"
          >
            {PALETTE_ORDER.map((id) => {
              const spec = INK_PALETTES[id];
              const selected = id === activePalette;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={disabled}
                  onClick={() => setActivePalette(id)}
                  className={`relative inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-semibold transition-colors @[520px]:px-3 ${
                    selected
                      ? "text-[var(--accent-fg)]"
                      : "text-[var(--muted)] hover:text-[var(--fg)]"
                  } disabled:cursor-not-allowed`}
                >
                  {selected && (
                    <motion.span
                      layoutId={`${uid}-ink-pill`}
                      transition={spring}
                      className="absolute inset-0 rounded-full bg-[var(--accent)]"
                    />
                  )}
                  <span
                    aria-hidden="true"
                    className="relative z-10 h-2.5 w-2.5 rounded-full border border-white/35"
                    style={{ background: spec.swatch }}
                  />
                  <span className="relative z-10">{spec.label}</span>
                </button>
              );
            })}
          </div>

          <motion.button
            type="button"
            disabled={disabled || reduced}
            whileTap={disabled || reduced ? undefined : { scale: 0.93 }}
            transition={snappy}
            onClick={triggerCenterBurst}
            className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[10.5px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Sparkles size={11} aria-hidden="true" />
            <span>Burst</span>
          </motion.button>
        </footer>
      </div>
    </ProShell>
  );
}

export default ProFluidInkCursor;
