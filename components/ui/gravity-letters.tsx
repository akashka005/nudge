"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Orbit, Wind } from "lucide-react";
import { playSound } from "./ui-sound";

type Body = {
  id: number;
  char: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  color: string;
};

const CHARS = ["N", "U", "D", "G", "E", "R", "A", "R", "E", "✦", "⌘", "UI"];
const COLORS = [
  "var(--accent)",
  "#ffffff",
  "#1A73F2",
  "#34C759",
  "#AF52DE",
  "#e5e5e5",
];

export function GravityLetters({
  className = "",
}: {
  className?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const bodiesRef = useRef<Body[]>([]);
  const zeroGRef = useRef(false);
  const nextId = useRef(1);
  const [rendered, setRendered] = useState<Body[]>([]);
  const [zeroG, setZeroG] = useState(false);

  const spawn = useCallback((x?: number, y?: number) => {
    const el = boxRef.current;
    if (!el) return;
    const w = el.clientWidth || 280;
    const id = nextId.current++;
    const index = id - 1;
    const isZeroG = zeroGRef.current;

    const body: Body = {
      id,
      char: CHARS[index % CHARS.length],
      x: x ?? 36 + Math.random() * Math.max(40, w - 72),
      y: y ?? 24,
      vx: isZeroG
        ? (Math.random() - 0.5) * 2.4
        : (Math.random() - 0.5) * 4.2,
      vy: isZeroG
        ? (Math.random() - 0.5) * 2.4
        : -1.5 - Math.random() * 2.5,
      rot: (Math.random() - 0.5) * 30,
      vrot: isZeroG
        ? (Math.random() - 0.5) * 2.2
        : (Math.random() - 0.5) * 6,
      color: COLORS[index % COLORS.length],
    };
    bodiesRef.current = [...bodiesRef.current.slice(-17), body];
  }, []);

  const handleToggleZeroG = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const next = !zeroG;
    zeroGRef.current = next;
    setZeroG(next);

    if (next) {
      bodiesRef.current = bodiesRef.current.map((b) => {
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.8 + Math.random() * 1.25;
        return {
          ...b,
          vx: Math.cos(angle) * speed,
          vy: -0.5 + Math.sin(angle) * speed,
          vrot: (Math.random() - 0.5) * 2.2,
        };
      });
      playSound("glint");
    } else {
      playSound("clack");
    }
  };

  const handleBurst = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const el = boxRef.current;
    const w = el?.clientWidth || 280;
    const h = el?.clientHeight || 190;
    const cx = w * 0.5;
    const cy = h * 0.68;

    if (bodiesRef.current.length === 0) {
      for (let i = 0; i < 4; i++) {
        spawn(cx + (i - 1.5) * 28, h * 0.45);
      }
    }

    const isZeroG = zeroGRef.current;
    bodiesRef.current = bodiesRef.current.map((b) => {
      const dx = b.x - cx;
      const dy = b.y - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const outward = isZeroG
        ? 2.4 + Math.random() * 2.4
        : 3.2 + Math.random() * 3.8;
      return {
        ...b,
        vx: (dx / dist) * outward + (Math.random() - 0.5) * 3.6,
        vy: isZeroG
          ? -2.2 - Math.random() * 2.8 + (dy / dist) * 1.4
          : -6.2 - Math.random() * 4.6,
        vrot: (Math.random() - 0.5) * 14,
      };
    });

    playSound("whoosh");
  };

  useEffect(() => {
    let cancelled = false;

    const timer = window.setTimeout(() => {
      if (cancelled) return;
      for (let i = 0; i < 6; i++) {
        spawn(48 + i * 36, 20 + (i % 2) * 18);
      }
    }, 120);

    let raf = 0;
    const radius = 19;

    const step = () => {
      if (cancelled) return;
      const el = boxRef.current;
      if (el) {
        const w = el.clientWidth || 280;
        const h = el.clientHeight || 190;
        const list = bodiesRef.current;
        const isZeroG = zeroGRef.current;

        for (let i = 0; i < list.length; i++) {
          const b = list[i];

          if (isZeroG) {
            const speed = Math.hypot(b.vx, b.vy);
            if (speed > 2.9) {
              b.vx *= 0.985;
              b.vy *= 0.985;
            } else if (speed < 0.42) {
              const angle = Math.atan2(b.vy, b.vx) || (b.id * 1.37) % (Math.PI * 2);
              b.vx = Math.cos(angle) * 0.55;
              b.vy = Math.sin(angle) * 0.55;
            }
            b.vrot *= 0.996;
          } else {
            b.vy += 0.36;
          }

          b.x += b.vx;
          b.y += b.vy;
          b.rot += b.vrot;

          if (isZeroG) {
            if (b.y > h - radius - 6) {
              b.y = h - radius - 6;
              b.vy = -Math.abs(b.vy) * 0.95;
              b.vrot += (Math.random() - 0.5) * 0.6;
            }
            if (b.y < radius + 6) {
              b.y = radius + 6;
              b.vy = Math.abs(b.vy) * 0.95;
              b.vrot += (Math.random() - 0.5) * 0.6;
            }
            if (b.x < radius + 6) {
              b.x = radius + 6;
              b.vx = Math.abs(b.vx) * 0.95;
              b.vrot += (Math.random() - 0.5) * 0.6;
            }
            if (b.x > w - radius - 6) {
              b.x = w - radius - 6;
              b.vx = -Math.abs(b.vx) * 0.95;
              b.vrot += (Math.random() - 0.5) * 0.6;
            }
          } else {
            if (b.y > h - radius - 8) {
              b.y = h - radius - 8;
              b.vy *= -0.52;
              b.vx *= 0.88;
              b.vrot *= 0.82;
              if (Math.abs(b.vy) < 0.35) b.vy = 0;
            }
            if (b.y < radius + 6) {
              b.y = radius + 6;
              b.vy = Math.abs(b.vy) * 0.55;
            }
            if (b.x < radius + 6) {
              b.x = radius + 6;
              b.vx = Math.abs(b.vx) * 0.65;
            }
            if (b.x > w - radius - 6) {
              b.x = w - radius - 6;
              b.vx = -Math.abs(b.vx) * 0.65;
            }
          }
        }

        // Pairwise elastic / damped circle collision
        const restitution = isZeroG ? 0.86 : 0.45;
        for (let i = 0; i < list.length; i++) {
          for (let j = i + 1; j < list.length; j++) {
            const a = list[i];
            const b = list[j];
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            const dist = Math.hypot(dx, dy);
            const minDist = radius * 1.92;
            if (dist > 0.001 && dist < minDist) {
              const overlap = (minDist - dist) * 0.5;
              const nx = dx / dist;
              const ny = dy / dist;
              a.x -= nx * overlap;
              a.y -= ny * overlap;
              b.x += nx * overlap;
              b.y += ny * overlap;
              const dvx = b.vx - a.vx;
              const dvy = b.vy - a.vy;
              const impulse = (dvx * nx + dvy * ny) * restitution;
              if (impulse < 0) {
                a.vx += nx * impulse;
                a.vy += ny * impulse;
                b.vx -= nx * impulse;
                b.vy -= ny * impulse;
              }
            }
          }
        }

        setRendered(list.map((b) => ({ ...b })));
      }
      raf = window.requestAnimationFrame(step);
    };

    raf = window.requestAnimationFrame(step);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      window.cancelAnimationFrame(raf);
    };
  }, [spawn]);

  return (
    <div
      ref={boxRef}
      role="button"
      tabIndex={0}
      aria-label="Drop gravity letters"
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        spawn(e.clientX - rect.left, e.clientY - rect.top);
        playSound("pop");
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          spawn();
          playSound("pop");
        }
      }}
      className={`relative h-full w-full cursor-pointer overflow-hidden select-none ${className}`}
    >
      {/* Floating micro-controls */}
      <div
        className="absolute right-2.5 top-2.5 z-10 flex items-center gap-1.5"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          aria-pressed={zeroG}
          aria-label={zeroG ? "Switch to normal gravity" : "Switch to zero gravity"}
          title={zeroG ? "Restore gravity" : "Zero-G float mode"}
          onClick={handleToggleZeroG}
          className={`inline-flex h-7 items-center gap-1 rounded-full border px-2.5 font-mono text-[10px] font-medium tracking-wider uppercase backdrop-blur-md transition-all duration-150 active:scale-95 ${
            zeroG
              ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
              : "border-[var(--border-hi)] bg-[var(--pill-bg)] text-[var(--muted)] hover:border-[var(--accent)] hover:text-[var(--fg)]"
          }`}
        >
          <Orbit size={11} className={zeroG ? "animate-spin" : ""} style={zeroG ? { animationDuration: "6s" } : undefined} />
          <span>0G</span>
        </button>

        <button
          type="button"
          aria-label="Shake and burst tiles"
          title="Shake / Burst tiles"
          onClick={handleBurst}
          className="inline-flex h-7 items-center gap-1 rounded-full border border-[var(--border-hi)] bg-[var(--pill-bg)] px-2.5 font-mono text-[10px] font-medium tracking-wider text-[var(--fg-2)] uppercase backdrop-blur-md transition-all duration-150 hover:border-[var(--accent)] hover:text-[var(--fg)] active:scale-95"
        >
          <Wind size={11} />
          <span>Burst</span>
        </button>
      </div>

      <div className="pointer-events-none absolute inset-0 grid place-items-center">
        <span className="font-mono text-[11px] tracking-widest text-neutral-500/70 uppercase">
          {zeroG ? "Zero-G · Click to float" : "Click to drop"}
        </span>
      </div>

      {rendered.map((b) => (
        <div
          key={b.id}
          className="pointer-events-none absolute left-0 top-0 flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-[#1a1a1d] font-mono text-xs font-bold shadow-md"
          style={{
            color: b.color,
            transform: `translate3d(${b.x - 18}px, ${b.y - 18}px, 0) rotate(${b.rot}deg)`,
          }}
        >
          {b.char}
        </div>
      ))}
    </div>
  );
}
