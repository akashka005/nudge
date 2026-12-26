"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { motion } from "motion/react";
import { Check, Copy, Play, Sparkles } from "lucide-react";
import { playSound } from "./ui-sound";

export interface SpringPreset {
  id: string;
  label: string;
  stiffness: number;
  damping: number;
  mass: number;
}

export const SPRING_PRESETS: readonly SpringPreset[] = [
  { id: "snappy", label: "Snappy", stiffness: 480, damping: 30, mass: 0.8 },
  { id: "bouncy", label: "Bouncy", stiffness: 340, damping: 12, mass: 1 },
  { id: "silky", label: "Silky", stiffness: 180, damping: 24, mass: 1.1 },
  { id: "heavy", label: "Heavy", stiffness: 260, damping: 28, mass: 2.2 },
] as const;

const DURATION_S = 1.5;
const SAMPLES = 120;
const SVG_W = 360;
const SVG_H = 148;
const PAD_L = 12;
const PAD_R = 12;
const PAD_T = 18;
const PAD_B = 22;
const Y_MIN = -0.18;
const Y_MAX = 1.62;

/**
 * Analytical solution to the 2nd-order damped harmonic oscillator:
 *   m * x'' + c * x' + k * (x - 1) = 0,   x(0) = 0, x'(0) = 0
 */
function evaluateSpring(
  t: number,
  stiffness: number,
  damping: number,
  mass: number,
): number {
  const omega0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));

  if (zeta < 1 - 1e-4) {
    const sq = Math.sqrt(1 - zeta * zeta);
    const omegaD = omega0 * sq;
    const env = Math.exp(-zeta * omega0 * t);
    return 1 - env * (Math.cos(omegaD * t) + (zeta / sq) * Math.sin(omegaD * t));
  }

  if (zeta <= 1 + 1e-4) {
    return 1 - Math.exp(-omega0 * t) * (1 + omega0 * t);
  }

  const s = Math.sqrt(zeta * zeta - 1);
  const r1 = -omega0 * (zeta - s);
  const r2 = -omega0 * (zeta + s);
  return 1 - (r2 * Math.exp(r1 * t) - r1 * Math.exp(r2 * t)) / (r2 - r1);
}

function mapX(t: number): number {
  return PAD_L + (t / DURATION_S) * (SVG_W - PAD_L - PAD_R);
}

function mapY(v: number): number {
  const clamped = Math.max(Y_MIN, Math.min(Y_MAX, v));
  const norm = (clamped - Y_MIN) / (Y_MAX - Y_MIN);
  return SVG_H - PAD_B - norm * (SVG_H - PAD_T - PAD_B);
}

export interface SpringLabProps {
  className?: string;
}

export function SpringLab({ className = "" }: SpringLabProps) {
  const [stiffness, setStiffness] = useState<number>(340);
  const [damping, setDamping] = useState<number>(12);
  const [mass, setMass] = useState<number>(1);
  const [pulseKey, setPulseKey] = useState<number>(0);
  const [copied, setCopied] = useState<boolean>(false);

  const uid = useId().replace(/:/g, "");
  const lastTickRef = useRef<number>(0);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const tickThrottled = () => {
    const now = performance.now();
    if (now - lastTickRef.current > 75) {
      lastTickRef.current = now;
      playSound("tick");
    }
  };

  const formattedMass = Number(mass.toFixed(1));
  const motionConfig = `transition={{ type: "spring", stiffness: ${stiffness}, damping: ${damping}, mass: ${formattedMass} }}`;

  const activePresetId =
    SPRING_PRESETS.find(
      (p) =>
        p.stiffness === stiffness &&
        p.damping === damping &&
        Math.abs(p.mass - formattedMass) < 0.01,
    )?.id ?? null;

  const curve = useMemo(() => {
    const points: { t: number; v: number; x: number; y: number }[] = [];
    let peak = 1;
    let peakIdx = 0;

    for (let i = 0; i <= SAMPLES; i++) {
      const t = (i / SAMPLES) * DURATION_S;
      const v = evaluateSpring(t, stiffness, damping, mass);
      const x = mapX(t);
      const y = mapY(v);
      points.push({ t, v, x, y });
      if (v > peak) {
        peak = v;
        peakIdx = i;
      }
    }

    const linePath = points
      .map((p, idx) => `${idx === 0 ? "M" : "L"}${p.x.toFixed(2)},${p.y.toFixed(2)}`)
      .join(" ");

    const eqY = mapY(1);
    const baseY = mapY(0);
    const areaPath = `${linePath} L${points[points.length - 1].x.toFixed(2)},${baseY.toFixed(2)} L${points[0].x.toFixed(2)},${baseY.toFixed(2)} Z`;

    const zeta = damping / (2 * Math.sqrt(stiffness * mass));
    const regime =
      zeta < 0.96
        ? "Underdamped"
        : zeta <= 1.06
          ? "Critical"
          : "Overdamped";

    // Approximate settle time (last time response deviates > 1.5% from 1.0)
    let settleIdx = 0;
    for (let i = points.length - 1; i >= 0; i--) {
      if (Math.abs(points[i].v - 1) > 0.015) {
        settleIdx = Math.min(points.length - 1, i + 1);
        break;
      }
    }
    const settleTime =
      settleIdx >= points.length - 1
        ? ">1.5s"
        : `${points[settleIdx].t.toFixed(2)}s`;

    const overshootPct = Math.max(0, Math.round((peak - 1) * 100));
    const peakPoint = overshootPct > 1 ? points[peakIdx] : null;

    return {
      linePath,
      areaPath,
      eqY,
      baseY,
      zeta,
      regime,
      settleTime,
      overshootPct,
      peakPoint,
    };
  }, [stiffness, damping, mass]);

  const applyPreset = (preset: SpringPreset) => {
    setStiffness(preset.stiffness);
    setDamping(preset.damping);
    setMass(preset.mass);
    setPulseKey((k) => k + 1);
    playSound("pop");
  };

  const triggerPulse = () => {
    setPulseKey((k) => k + 1);
    playSound("pop");
  };

  const copyConfig = async () => {
    try {
      await navigator.clipboard.writeText(motionConfig);
    } catch {
      /* Clipboard may be restricted; still confirm visually. */
    }
    setCopied(true);
    playSound("confirm");
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className={`flex flex-col gap-5 text-[var(--fg)] ${className}`}
      aria-label="Spring Physics Lab"
    >
      {/* Header + Quick Presets */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 font-mono text-[11px] text-[var(--muted)]"
          >
            <Sparkles size={11} style={{ color: "var(--accent)" }} />
            Spring Lab
          </span>
          <span className="font-mono text-[11px] text-[var(--muted-2)]">
            ζ = {curve.zeta.toFixed(2)} · {curve.regime}
          </span>
        </div>

        <div
          role="group"
          aria-label="Spring presets"
          className="flex flex-wrap items-center gap-1.5"
        >
          {SPRING_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={active}
                onClick={() => applyPreset(preset)}
                className={`rounded-full border px-3 py-1 text-[12px] font-medium transition-all ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--fg)]"
                    : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--muted)] hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: Interactive Playground + Analytical Curve & Sliders */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Interactive Draggable Puck Playground */}
        <div className="relative flex min-h-[220px] flex-col justify-between overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface-2)] p-4 lg:col-span-5">
          <div
            aria-hidden="true"
            className="dot-grid-bg pointer-events-none absolute inset-0 opacity-60"
          />

          {/* Top bar */}
          <div className="relative z-10 flex items-center justify-between gap-2">
            <span className="font-mono text-[10.5px] uppercase tracking-wider text-[var(--muted)]">
              Drag orb · snap back
            </span>
            <motion.button
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={triggerPulse}
              className="inline-flex h-7 items-center gap-1.5 rounded-full border border-[var(--border-hi)] bg-[var(--surface)] px-2.5 text-[11.5px] font-medium text-[var(--fg)] transition-colors hover:border-[var(--accent)]"
            >
              <Play
                size={10}
                fill="currentColor"
                style={{ color: "var(--accent)" }}
              />
              Pulse / Test
            </motion.button>
          </div>

          {/* Stage Center */}
          <div className="relative my-auto flex h-36 items-center justify-center">
            {/* Equilibrium crosshair & target ring */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute h-px w-28 bg-[var(--border)]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute h-24 w-px bg-[var(--border)]"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute h-16 w-16 rounded-full border border-dashed border-[var(--border-hi)]"
            />

            {/* Draggable Glowing Orb Puck */}
            <motion.div
              key={pulseKey}
              drag
              dragSnapToOrigin
              dragElastic={0.45}
              dragTransition={{
                bounceStiffness: stiffness,
                bounceDamping: damping,
              }}
              initial={
                pulseKey > 0 ? { x: -74, y: 18, scale: 0.78 } : false
              }
              animate={{ x: 0, y: 0, scale: 1 }}
              transition={{
                type: "spring",
                stiffness,
                damping,
                mass,
              }}
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.94 }}
              onDragEnd={() => playSound("tick")}
              role="button"
              tabIndex={0}
              aria-label="Draggable spring orb. Drag to test spring physics or press Enter to pulse."
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  triggerPulse();
                }
              }}
              className="relative z-10 flex h-14 w-14 cursor-grab touch-none items-center justify-center rounded-full border border-white/25 select-none active:cursor-grabbing"
              style={{
                background:
                  "radial-gradient(circle at 30% 26%, rgba(255,255,255,0.72), var(--accent) 52%, rgba(0,0,0,0.68) 100%)",
                boxShadow:
                  "0 12px 32px -6px var(--accent), 0 0 0 6px var(--accent-soft), inset 0 1px 4px rgba(255,255,255,0.55)",
              }}
            >
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 rounded-full bg-white/85 blur-[0.5px]"
              />
            </motion.div>
          </div>

          {/* Bottom live metrics */}
          <div className="relative z-10 flex items-center justify-between font-mono text-[10.5px] text-[var(--muted)]">
            <span>Settle {curve.settleTime}</span>
            <span>Overshoot +{curve.overshootPct}%</span>
          </div>
        </div>

        {/* Right Column: Live Analytical SVG Curve + Range Sliders */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-7">
          {/* SVG Damped Harmonic Response Curve */}
          <div className="relative overflow-hidden rounded-[20px] border border-[var(--border)] bg-[var(--surface-2)] px-3 pt-2.5 pb-2">
            <div className="mb-1 flex items-center justify-between px-1 font-mono text-[10.5px] text-[var(--muted)]">
              <span>Response x(t) · t ∈ [0, 1.5s]</span>
              <span style={{ color: "var(--accent)" }}>Target = 1.0</span>
            </div>

            <svg
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              className="h-[136px] w-full overflow-visible"
              role="img"
              aria-label={`Damped harmonic spring curve for stiffness ${stiffness}, damping ${damping}, mass ${formattedMass}`}
            >
              <defs>
                <linearGradient
                  id={`fill-${uid}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop
                    offset="0%"
                    stopColor="var(--accent)"
                    stopOpacity="0.26"
                  />
                  <stop
                    offset="100%"
                    stopColor="var(--accent)"
                    stopOpacity="0.0"
                  />
                </linearGradient>
                <filter
                  id={`glow-${uid}`}
                  x="-15%"
                  y="-25%"
                  width="130%"
                  height="150%"
                >
                  <feGaussianBlur stdDeviation="2.6" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Vertical time gridlines */}
              {[0, 0.5, 1.0, 1.5].map((sec) => {
                const gx = mapX(sec);
                return (
                  <g key={sec}>
                    <line
                      x1={gx}
                      y1={PAD_T - 4}
                      x2={gx}
                      y2={SVG_H - PAD_B}
                      stroke="var(--border)"
                      strokeWidth={1}
                    />
                    <text
                      x={gx}
                      y={SVG_H - 6}
                      textAnchor={
                        sec === 0 ? "start" : sec === 1.5 ? "end" : "middle"
                      }
                      fill="var(--muted-2)"
                      fontSize="9.5"
                      fontFamily="var(--font-mono)"
                    >
                      {sec.toFixed(1)}s
                    </text>
                  </g>
                );
              })}

              {/* Baseline (0.0) */}
              <line
                x1={PAD_L}
                y1={curve.baseY}
                x2={SVG_W - PAD_R}
                y2={curve.baseY}
                stroke="var(--border)"
                strokeWidth={1}
              />

              {/* Glowing target equilibrium line (1.0) */}
              <line
                x1={PAD_L}
                y1={curve.eqY}
                x2={SVG_W - PAD_R}
                y2={curve.eqY}
                stroke="var(--accent)"
                strokeOpacity={0.55}
                strokeWidth={1.25}
                strokeDasharray="4 4"
                filter={`url(#glow-${uid})`}
              />

              {/* Shaded response fill */}
              <path d={curve.areaPath} fill={`url(#fill-${uid})`} />

              {/* Exact analytical spring response path */}
              <path
                d={curve.linePath}
                fill="none"
                stroke="var(--accent)"
                strokeWidth={2.3}
                strokeLinecap="round"
                strokeLinejoin="round"
                filter={`url(#glow-${uid})`}
              />

              {/* Start dot & peak overshoot dot */}
              <circle
                cx={mapX(0)}
                cy={mapY(0)}
                r={3}
                fill="var(--surface)"
                stroke="var(--accent)"
                strokeWidth={2}
              />
              {curve.peakPoint && (
                <circle
                  cx={curve.peakPoint.x}
                  cy={curve.peakPoint.y}
                  r={3.2}
                  fill="var(--accent)"
                  stroke="var(--surface)"
                  strokeWidth={1.5}
                />
              )}
            </svg>
          </div>

          {/* Live Range Sliders */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {/* Stiffness */}
            <div className="flex flex-col gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5">
              <div className="flex items-center justify-between text-[12px]">
                <label
                  htmlFor={`stiffness-${uid}`}
                  className="font-medium text-[var(--fg-2)]"
                >
                  Stiffness
                </label>
                <span className="font-mono text-[11.5px] text-[var(--fg)]">
                  {stiffness}
                </span>
              </div>
              <input
                id={`stiffness-${uid}`}
                type="range"
                min={80}
                max={700}
                step={5}
                value={stiffness}
                onChange={(e) => {
                  setStiffness(Number(e.target.value));
                  tickThrottled();
                }}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--surface-3)] accent-[var(--accent)]"
              />
            </div>

            {/* Damping */}
            <div className="flex flex-col gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5">
              <div className="flex items-center justify-between text-[12px]">
                <label
                  htmlFor={`damping-${uid}`}
                  className="font-medium text-[var(--fg-2)]"
                >
                  Damping
                </label>
                <span className="font-mono text-[11.5px] text-[var(--fg)]">
                  {damping}
                </span>
              </div>
              <input
                id={`damping-${uid}`}
                type="range"
                min={6}
                max={50}
                step={1}
                value={damping}
                onChange={(e) => {
                  setDamping(Number(e.target.value));
                  tickThrottled();
                }}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--surface-3)] accent-[var(--accent)]"
              />
            </div>

            {/* Mass */}
            <div className="flex flex-col gap-1.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5">
              <div className="flex items-center justify-between text-[12px]">
                <label
                  htmlFor={`mass-${uid}`}
                  className="font-medium text-[var(--fg-2)]"
                >
                  Mass
                </label>
                <span className="font-mono text-[11.5px] text-[var(--fg)]">
                  {formattedMass}
                </span>
              </div>
              <input
                id={`mass-${uid}`}
                type="range"
                min={0.4}
                max={3.0}
                step={0.1}
                value={mass}
                onChange={(e) => {
                  setMass(Number(e.target.value));
                  tickThrottled();
                }}
                className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[var(--surface-3)] accent-[var(--accent)]"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Motion Config Output + 1-Click Copy */}
      <div className="flex flex-col items-stretch justify-between gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5 sm:flex-row sm:items-center">
        <code className="overflow-x-auto whitespace-nowrap font-mono text-[11.5px] text-[var(--fg-2)]">
          {motionConfig}
        </code>

        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          onClick={copyConfig}
          aria-live="polite"
          className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[var(--border-hi)] bg-[var(--surface)] px-3 text-[12px] font-semibold text-[var(--fg)] transition-colors hover:border-[var(--accent)]"
        >
          {copied ? (
            <>
              <Check size={13} className="text-[#34C759]" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy size={13} style={{ color: "var(--accent)" }} />
              <span>Copy Motion Config</span>
            </>
          )}
        </motion.button>
      </div>
    </div>
  );
}
