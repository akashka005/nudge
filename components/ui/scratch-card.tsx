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
import { RotateCcw, Sparkles } from "lucide-react";
import { playSound } from "./ui-sound";

export interface ScratchCardProps {
  className?: string;
}

const REVEAL_THRESHOLD = 0.45;
const BRUSH_RADIUS = 19;

const SPARKLES = [
  { id: 0, dx: -82, dy: -46, size: 6, delay: 0 },
  { id: 1, dx: -54, dy: -70, size: 5, delay: 0.03 },
  { id: 2, dx: -16, dy: -76, size: 7, delay: 0.02 },
  { id: 3, dx: 24, dy: -74, size: 5, delay: 0.05 },
  { id: 4, dx: 62, dy: -56, size: 6, delay: 0.01 },
  { id: 5, dx: 88, dy: -22, size: 5, delay: 0.04 },
  { id: 6, dx: 84, dy: 24, size: 6, delay: 0.02 },
  { id: 7, dx: 52, dy: 62, size: 7, delay: 0.06 },
  { id: 8, dx: 12, dy: 70, size: 5, delay: 0.03 },
  { id: 9, dx: -32, dy: 66, size: 6, delay: 0.04 },
  { id: 10, dx: -68, dy: 44, size: 5, delay: 0.01 },
  { id: 11, dx: -88, dy: 6, size: 6, delay: 0.05 },
] as const;

function paintMetallicFoil(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;

  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  if (width === 0 || height === 0) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalCompositeOperation = "source-over";

  // Brushed dark-silver metallic base gradient
  const baseGrad = ctx.createLinearGradient(0, 0, width, height);
  baseGrad.addColorStop(0, "#1c1c21");
  baseGrad.addColorStop(0.22, "#35353e");
  baseGrad.addColorStop(0.42, "#565663");
  baseGrad.addColorStop(0.58, "#2b2b33");
  baseGrad.addColorStop(0.78, "#454550");
  baseGrad.addColorStop(1, "#1a1a1f");
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // Diagonal specular metallic sheen band
  const sheen = ctx.createLinearGradient(
    width * 0.12,
    0,
    width * 0.88,
    height,
  );
  sheen.addColorStop(0, "rgba(255, 255, 255, 0)");
  sheen.addColorStop(0.42, "rgba(255, 255, 255, 0.04)");
  sheen.addColorStop(0.5, "rgba(255, 255, 255, 0.2)");
  sheen.addColorStop(0.58, "rgba(255, 255, 255, 0.04)");
  sheen.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, width, height);

  // Subtle brushed metal micro-lines
  ctx.save();
  for (let y = 0; y < height; y += 2.5) {
    const alpha = ((y * 17) % 10) * 0.0045 + 0.012;
    ctx.strokeStyle =
      y % 5 === 0
        ? `rgba(255, 255, 255, ${alpha})`
        : `rgba(0, 0, 0, ${alpha * 1.4})`;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle inner metallic hairline frame
  ctx.strokeStyle = "rgba(255, 255, 255, 0.13)";
  ctx.lineWidth = 1;
  ctx.strokeRect(10.5, 10.5, Math.max(0, width - 21), Math.max(0, height - 21));

  // Crisp etched label text
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
  ctx.font =
    '600 11.5px "Geist Mono", "JetBrains Mono", ui-monospace, monospace';
  ctx.fillText("✦  SCRATCH TO REVEAL  ✦", width / 2, height / 2 - 7);

  ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
  ctx.font =
    '500 10.5px "Inter Variable", Inter, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText("Drag across metallic foil", width / 2, height / 2 + 12);
}

function measureScratchedRatio(canvas: HTMLCanvasElement): number {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx || canvas.width === 0 || canvas.height === 0) return 0;

  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const stride = 16 * 4;
  let cleared = 0;
  let total = 0;

  for (let i = 3; i < data.length; i += stride) {
    total += 1;
    if (data[i] < 128) cleared += 1;
  }

  return total === 0 ? 0 : cleared / total;
}

export function ScratchCard({ className = "" }: ScratchCardProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef<boolean>(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const lastSampleRef = useRef<number>(0);
  const lastTickRef = useRef<number>(0);
  const revealedRef = useRef<boolean>(false);

  const [revealed, setRevealed] = useState<boolean>(false);
  const [burstKey, setBurstKey] = useState<number>(0);

  useEffect(() => {
    revealedRef.current = revealed;
  }, [revealed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    paintMetallicFoil(canvas);

    let prevW = container.clientWidth;
    let prevH = container.clientHeight;

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const nextW = Math.round(entry.contentRect.width);
      const nextH = Math.round(entry.contentRect.height);
      if (
        !revealedRef.current &&
        (Math.abs(nextW - prevW) > 2 || Math.abs(nextH - prevH) > 2)
      ) {
        prevW = nextW;
        prevH = nextH;
        paintMetallicFoil(canvas);
      }
    });

    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  const triggerReveal = useCallback(() => {
    if (revealedRef.current) return;
    revealedRef.current = true;
    setRevealed(true);
    setBurstKey((k) => k + 1);
    playSound("chime");
  }, []);

  const scratchAt = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas || revealedRef.current) return;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;

    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = BRUSH_RADIUS * 2;
    ctx.strokeStyle = "#000000";
    ctx.fillStyle = "#000000";

    const prev = lastPointRef.current;
    if (prev) {
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(x, y);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(x, y, BRUSH_RADIUS, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    lastPointRef.current = { x, y };

    const now = performance.now();
    if (now - lastTickRef.current > 115) {
      lastTickRef.current = now;
      playSound("tick");
    }
  }, []);

  const evaluateCompletion = useCallback(
    (force = false) => {
      const canvas = canvasRef.current;
      if (!canvas || revealedRef.current) return;
      const now = performance.now();
      if (!force && now - lastSampleRef.current < 90) return;
      lastSampleRef.current = now;

      if (measureScratchedRatio(canvas) > REVEAL_THRESHOLD) {
        triggerReveal();
      }
    },
    [triggerReveal],
  );

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (revealedRef.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    lastPointRef.current = null;
    scratchAt(event.clientX, event.clientY);
    evaluateCompletion();
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current || revealedRef.current) return;
    scratchAt(event.clientX, event.clientY);
    evaluateCompletion();
  };

  const handlePointerEnd = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPointRef.current = null;
    evaluateCompletion(true);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if ((event.key === "Enter" || event.key === " ") && !revealedRef.current) {
      event.preventDefault();
      triggerReveal();
    }
  };

  const handleReset = () => {
    playSound("clack");
    revealedRef.current = false;
    drawingRef.current = false;
    lastPointRef.current = null;
    setRevealed(false);
    const canvas = canvasRef.current;
    if (canvas) {
      paintMetallicFoil(canvas);
    }
  };

  return (
    <div
      ref={containerRef}
      role="region"
      aria-label="Metallic foil scratch card"
      className={`relative h-[190px] w-full overflow-hidden rounded-[20px] border border-[var(--border-hi)] bg-[#09090b] select-none ${className}`}
    >
      {/* Sleek Dark Reveal Surface */}
      <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-5 text-center">
        {/* Subtle shimmer glow behind reward */}
        <motion.div
          aria-hidden="true"
          animate={
            revealed
              ? { opacity: [0.55, 0.9, 0.65], scale: [0.96, 1.06, 1] }
              : { opacity: 0.45, scale: 1 }
          }
          transition={{ duration: 2.2, ease: "easeInOut" }}
          className="pointer-events-none absolute -top-12 left-1/2 h-40 w-64 -translate-x-1/2 rounded-full blur-[54px]"
          style={{ background: "var(--accent-soft)" }}
        />

        {/* Subtle diagonal sheen sweep on reveal */}
        {revealed && (
          <motion.div
            aria-hidden="true"
            initial={{ x: "-130%" }}
            animate={{ x: "230%" }}
            transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none absolute inset-y-0 w-1/3 -skew-x-12 bg-gradient-to-r from-transparent via-white/14 to-transparent"
          />
        )}

        <div className="relative z-10 flex flex-col items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-[0.14em] uppercase"
            style={{ color: "var(--accent)" }}
          >
            <Sparkles size={10} />
            ✦ RARE FIND · NUDGE STUDIO
          </span>

          <p className="max-w-[260px] text-balance text-[16px] font-semibold leading-snug tracking-[-0.025em] text-white">
            Built with 274 handcrafted primitives
          </p>

          <span className="font-mono text-[10.5px] text-zinc-400">
            Zero lock-in · Copy-paste TSX
          </span>
        </div>

        {/* Crisp Sparkle Burst on Reveal */}
        <AnimatePresence>
          {burstKey > 0 && revealed && (
            <div
              key={burstKey}
              aria-hidden="true"
              className="pointer-events-none absolute left-1/2 top-1/2 z-10"
            >
              {SPARKLES.map((p) => (
                <motion.span
                  key={p.id}
                  initial={{ x: 0, y: 0, scale: 0.2, opacity: 1 }}
                  animate={{
                    x: p.dx,
                    y: p.dy,
                    scale: [0.2, 1.15, 0],
                    opacity: [1, 1, 0],
                  }}
                  transition={{
                    duration: 0.72,
                    delay: p.delay,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="absolute rounded-full"
                  style={{
                    width: p.size,
                    height: p.size,
                    marginLeft: -p.size / 2,
                    marginTop: -p.size / 2,
                    background: p.id % 2 === 0 ? "var(--accent)" : "#ffffff",
                    boxShadow: "0 0 10px var(--accent)",
                  }}
                />
              ))}
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* Interactive Metallic Foil Canvas */}
      <div
        role="button"
        tabIndex={revealed ? -1 : 0}
        aria-label="Scratch metallic foil to reveal reward, or press Enter"
        onKeyDown={handleKeyDown}
        className={`absolute inset-0 z-10 transition-opacity duration-500 ${
          revealed ? "pointer-events-none opacity-0" : "opacity-100"
        }`}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          className="h-full w-full cursor-crosshair touch-none block"
        />
      </div>

      {/* Corner Reset Button */}
      <button
        type="button"
        onClick={handleReset}
        aria-label="Reset scratch card"
        title="Reset scratch card"
        className="absolute right-2.5 top-2.5 z-20 inline-flex h-7 items-center gap-1 rounded-full border border-white/15 bg-black/55 px-2.5 font-mono text-[10.5px] font-medium text-zinc-200 backdrop-blur-md transition-colors hover:border-white/30 hover:bg-black/75 hover:text-white"
      >
        <RotateCcw size={11} />
        <span>Reset</span>
      </button>
    </div>
  );
}
