"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AudioLines,
  Brain,
  Hand,
  Mic,
  MicOff,
  Radio,
  Volume2,
  Waves,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useInViewActive,
  useProMotion,
} from "./_shared/motion";

export type VoiceResonatorMode = "idle" | "listening" | "thinking" | "speaking";

export interface ProVoiceReactiveResonatorProps {
  title?: string;
  mode?: VoiceResonatorMode;
  defaultMode?: VoiceResonatorMode;
  onModeChange?: (mode: VoiceResonatorMode) => void;
  muted?: boolean;
  defaultMuted?: boolean;
  onMutedChange?: (muted: boolean) => void;
  onBargeIn?: () => void;
  transcriptHint?: string;
  state?: "ready" | "loading" | "empty" | "error";
  onRetry?: () => void;
  disabled?: boolean;
  className?: string;
}

interface ModeProfile {
  label: string;
  telemetry: string;
  caption: string;
  amp: number;
  speed: number;
  harmonics: number;
  glow: number;
  primaryRgb: [number, number, number];
  secondaryRgb: [number, number, number];
  staticBands: number[];
}

const MODE_ORDER: VoiceResonatorMode[] = [
  "idle",
  "listening",
  "thinking",
  "speaking",
];

const MODE_PROFILES: Record<VoiceResonatorMode, ModeProfile> = {
  idle: {
    label: "Idle",
    telemetry: "Standby · 48 kHz",
    caption: "Voice channel armed — wake word or tap Listening",
    amp: 0.14,
    speed: 0.7,
    harmonics: 2,
    glow: 0.22,
    primaryRgb: [138, 138, 152],
    secondaryRgb: [247, 80, 1],
    staticBands: [0.16, 0.2, 0.24, 0.22, 0.28, 0.32, 0.3, 0.25, 0.22, 0.19, 0.17, 0.14],
  },
  listening: {
    label: "Listening",
    telemetry: "VAD Active · −18 dBFS",
    caption: "Streaming mic ingress · live barge-in ready",
    amp: 0.56,
    speed: 1.9,
    harmonics: 5,
    glow: 0.55,
    primaryRgb: [16, 185, 129],
    secondaryRgb: [56, 189, 248],
    staticBands: [0.28, 0.44, 0.62, 0.78, 0.68, 0.84, 0.74, 0.58, 0.66, 0.48, 0.34, 0.24],
  },
  thinking: {
    label: "Thinking",
    telemetry: "Reasoning · 142 ms TTFT",
    caption: "Synthesizing response cadence & tool context",
    amp: 0.42,
    speed: 2.6,
    harmonics: 4,
    glow: 0.5,
    primaryRgb: [245, 158, 11],
    secondaryRgb: [247, 80, 1],
    staticBands: [0.32, 0.52, 0.4, 0.64, 0.46, 0.7, 0.7, 0.46, 0.64, 0.4, 0.52, 0.32],
  },
  speaking: {
    label: "Speaking",
    telemetry: "TTS Duplex · 24 kHz PCM",
    caption: "Full-duplex output active — interrupt anytime",
    amp: 0.88,
    speed: 2.3,
    harmonics: 6,
    glow: 0.78,
    primaryRgb: [247, 80, 1],
    secondaryRgb: [251, 146, 60],
    staticBands: [0.36, 0.58, 0.84, 0.94, 0.76, 0.96, 0.88, 0.72, 0.82, 0.6, 0.42, 0.3],
  },
};

const BAND_COUNT = 12;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function getModeAccentCss(mode: VoiceResonatorMode, muted: boolean): string {
  if (muted) return "var(--muted)";
  if (mode === "listening") return "color-mix(in srgb, #10b981 68%, var(--fg))";
  if (mode === "thinking") return "color-mix(in srgb, #d97706 70%, var(--fg))";
  if (mode === "speaking") return "var(--accent)";
  return "var(--fg-2)";
}

export default function ProVoiceReactiveResonator({
  title = "Voice Reactive Resonator",
  mode,
  defaultMode = "speaking",
  onModeChange,
  muted,
  defaultMuted = false,
  onMutedChange,
  onBargeIn,
  transcriptHint,
  state = "ready",
  onRetry,
  disabled = false,
  className = "",
}: ProVoiceReactiveResonatorProps) {
  const uid = useId();
  const { spring, snappy, reduced } = useProMotion();

  const shellRef = useRef<HTMLDivElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const bandBarRefs = useRef<(HTMLDivElement | null)[]>([]);
  const bargePulseRef = useRef(0);
  const bargeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isInView = useInViewActive(shellRef, "120px");

  const [activeMode, setActiveMode] = useControllable<VoiceResonatorMode>(
    mode,
    defaultMode,
    onModeChange,
  );
  const [isMuted, setIsMuted] = useControllable<boolean>(
    muted,
    defaultMuted,
    onMutedChange,
  );
  const [bargeFlash, setBargeFlash] = useState(false);
  const [bargeCount, setBargeCount] = useState(0);

  // Refs synced in effect so rAF loop morphs smoothly without tearing down
  const modeRef = useRef<VoiceResonatorMode>(activeMode);
  const mutedRef = useRef<boolean>(isMuted);
  const staticRedrawRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    modeRef.current = activeMode;
    mutedRef.current = isMuted;
    staticRedrawRef.current?.();
  }, [activeMode, isMuted]);

  useEffect(() => {
    return () => {
      if (bargeTimerRef.current) clearTimeout(bargeTimerRef.current);
    };
  }, []);

  const handleBargeIn = useCallback(() => {
    if (disabled) return;
    bargePulseRef.current = 1;
    setActiveMode("listening");
    if (isMuted) setIsMuted(false);
    setBargeCount((c) => c + 1);
    setBargeFlash(true);
    if (bargeTimerRef.current) clearTimeout(bargeTimerRef.current);
    bargeTimerRef.current = setTimeout(() => {
      setBargeFlash(false);
    }, 1500);
    onBargeIn?.();
  }, [disabled, isMuted, onBargeIn, setActiveMode, setIsMuted]);

  // 60fps HTML5 canvas harmonic plasma ring + 12-band live level bars
  useEffect(() => {
    if (state !== "ready") return;
    const canvas = canvasRef.current;
    const wrap = canvasWrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = wrap.clientWidth || 220;
    let height = wrap.clientHeight || 120;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = Math.max(120, wrap.clientWidth || 220);
      height = Math.max(88, wrap.clientHeight || 120);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let isLightTheme =
      document.documentElement.getAttribute("data-theme") === "light";

    const themeObserver = new MutationObserver(() => {
      isLightTheme =
        document.documentElement.getAttribute("data-theme") === "light";
      if (reduced) drawFrame(0, 0);
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    const ro = new ResizeObserver(() => {
      resize();
      if (reduced) drawFrame(0, 0);
    });
    ro.observe(wrap);

    // Smoothly damped acoustic state
    const cur = {
      amp: MODE_PROFILES[modeRef.current].amp,
      speed: MODE_PROFILES[modeRef.current].speed,
      glow: MODE_PROFILES[modeRef.current].glow,
      r1: MODE_PROFILES[modeRef.current].primaryRgb[0],
      g1: MODE_PROFILES[modeRef.current].primaryRgb[1],
      b1: MODE_PROFILES[modeRef.current].primaryRgb[2],
      r2: MODE_PROFILES[modeRef.current].secondaryRgb[0],
      g2: MODE_PROFILES[modeRef.current].secondaryRgb[1],
      b2: MODE_PROFILES[modeRef.current].secondaryRgb[2],
      phase: 0,
      bands: Array.from({ length: BAND_COUNT }, () => 0.2),
    };

    const drawFrame = (dt: number, elapsed: number) => {
      const targetMode = modeRef.current;
      const targetMuted = mutedRef.current;
      const profile = MODE_PROFILES[targetMode];

      const effectiveAmp = targetMuted ? 0.05 : profile.amp;
      const effectiveSpeed = targetMuted ? 0.35 : profile.speed;
      const effectiveGlow = targetMuted ? 0.1 : profile.glow;
      const [tr1, tg1, tb1] = targetMuted
        ? [132, 132, 142]
        : profile.primaryRgb;
      const [tr2, tg2, tb2] = targetMuted
        ? [100, 100, 112]
        : profile.secondaryRgb;

      const damp = reduced ? 1 : Math.min(1, dt * 6.5);
      cur.amp = lerp(cur.amp, effectiveAmp, damp);
      cur.speed = lerp(cur.speed, effectiveSpeed, damp);
      cur.glow = lerp(cur.glow, effectiveGlow, damp);
      cur.r1 = lerp(cur.r1, tr1, damp);
      cur.g1 = lerp(cur.g1, tg1, damp);
      cur.b1 = lerp(cur.b1, tb1, damp);
      cur.r2 = lerp(cur.r2, tr2, damp);
      cur.g2 = lerp(cur.g2, tg2, damp);
      cur.b2 = lerp(cur.b2, tb2, damp);

      cur.phase += dt * cur.speed;

      // Decay barge-in shockwave
      if (bargePulseRef.current > 0.002) {
        bargePulseRef.current = Math.max(
          0,
          bargePulseRef.current - dt * 2.1,
        );
      } else {
        bargePulseRef.current = 0;
      }

      // Speech cadence envelope for Speaking mode
      const speechSyllable =
        targetMode === "speaking" && !targetMuted && !reduced
          ? 0.62 +
            0.38 *
              Math.max(
                0,
                Math.sin(elapsed * 5.8) * Math.cos(elapsed * 2.3 + 0.5),
              )
          : 1;

      const liveAmp = cur.amp * speechSyllable;

      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const minDim = Math.min(width, height);
      const baseRadius = Math.max(24, minDim * 0.31);

      const c1 = `${Math.round(cur.r1)}, ${Math.round(cur.g1)}, ${Math.round(cur.b1)}`;
      const c2 = `${Math.round(cur.r2)}, ${Math.round(cur.g2)}, ${Math.round(cur.b2)}`;

      // Ambient radial plasma aura
      const auraR = baseRadius * (1.75 + liveAmp * 0.35);
      const aura = ctx.createRadialGradient(cx, cy, baseRadius * 0.25, cx, cy, auraR);
      const auraAlpha = isLightTheme ? cur.glow * 0.22 : cur.glow * 0.36;
      aura.addColorStop(0, `rgba(${c1}, ${auraAlpha})`);
      aura.addColorStop(0.55, `rgba(${c2}, ${auraAlpha * 0.42})`);
      aura.addColorStop(1, `rgba(${c1}, 0)`);
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
      ctx.fill();

      // Barge-in radial shockwave ring
      if (bargePulseRef.current > 0.01) {
        const progress = 1 - bargePulseRef.current;
        const shockRadius = baseRadius * (0.85 + progress * 1.45);
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, shockRadius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(16, 185, 129, ${bargePulseRef.current * 0.85})`;
        ctx.lineWidth = 2.4 * bargePulseRef.current + 0.6;
        ctx.stroke();
        ctx.restore();
      }

      // 3 layered harmonic plasma waveform rings
      const steps = 112;
      const layers = [
        {
          freqA: profile.harmonics,
          freqB: profile.harmonics + 2,
          phaseScale: 1,
          radOffset: 0,
          ampScale: 1,
          stroke: `rgba(${c1}, ${isLightTheme ? 0.92 : 0.95})`,
          width: 2.1,
        },
        {
          freqA: Math.max(2, profile.harmonics - 1),
          freqB: profile.harmonics + 3,
          phaseScale: -1.35,
          radOffset: 3.5,
          ampScale: 0.78,
          stroke: `rgba(${c2}, ${isLightTheme ? 0.62 : 0.72})`,
          width: 1.45,
        },
        {
          freqA: profile.harmonics + 1,
          freqB: 2,
          phaseScale: 0.68,
          radOffset: -3,
          ampScale: 0.56,
          stroke: isLightTheme
            ? `rgba(24, 24, 27, ${0.22 + cur.glow * 0.2})`
            : `rgba(255, 255, 255, ${0.28 + cur.glow * 0.25})`,
          width: 1.05,
        },
      ];

      ctx.save();
      if (!isLightTheme) {
        ctx.globalCompositeOperation = "lighter";
      }

      for (const layer of layers) {
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const theta = (i / steps) * Math.PI * 2;
          const wave1 = Math.sin(
            theta * layer.freqA + cur.phase * layer.phaseScale,
          );
          const wave2 = Math.cos(
            theta * layer.freqB - cur.phase * layer.phaseScale * 1.4,
          );
          const thinkingOrb =
            targetMode === "thinking"
              ? Math.sin(theta * 3 - cur.phase * 2.2) * 0.45
              : 0;
          const radialPerturb =
            (wave1 * 0.58 + wave2 * 0.34 + thinkingOrb) *
            (baseRadius * 0.24 * liveAmp * layer.ampScale);
          const r =
            baseRadius +
            layer.radOffset +
            radialPerturb +
            bargePulseRef.current * 6;
          const x = cx + Math.cos(theta) * r;
          const y = cy + Math.sin(theta) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = layer.stroke;
        ctx.lineWidth = layer.width;
        ctx.stroke();
      }
      ctx.restore();

      // Subtle inner precision reticle ring
      ctx.beginPath();
      ctx.arc(cx, cy, baseRadius * 0.68, 0, Math.PI * 2);
      ctx.strokeStyle = isLightTheme
        ? "rgba(9, 9, 11, 0.1)"
        : "rgba(255, 255, 255, 0.12)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Update 12-band frequency bars via direct transform (zero React re-renders)
      for (let b = 0; b < BAND_COUNT; b++) {
        const barEl = bandBarRefs.current[b];
        if (!barEl) continue;
        let targetLevel: number;
        if (targetMuted) {
          targetLevel = 0.08;
        } else if (reduced) {
          targetLevel = profile.staticBands[b] ?? 0.25;
        } else {
          const centerBell =
            1 - Math.abs(b - (BAND_COUNT - 1) / 2) / (BAND_COUNT * 0.62);
          const oscA =
            0.5 +
            0.5 *
              Math.sin(
                elapsed * (3.2 + cur.speed * 1.8) + b * 0.72,
              );
          const oscB =
            0.5 +
            0.5 *
              Math.cos(
                elapsed * (2.1 + cur.speed * 1.1) - b * 1.15,
              );
          targetLevel = Math.min(
            1,
            Math.max(
              0.08,
              0.09 +
                liveAmp *
                  centerBell *
                  (0.42 + oscA * 0.44 + oscB * 0.28) +
                bargePulseRef.current * 0.45,
            ),
          );
        }
        cur.bands[b] = lerp(cur.bands[b], targetLevel, reduced ? 1 : 0.28);
        barEl.style.transform = `scaleY(${cur.bands[b].toFixed(3)})`;
      }
    };

    if (reduced || !isInView) {
      staticRedrawRef.current = () => drawFrame(0, 0);
      drawFrame(0, 0);
      return () => {
        staticRedrawRef.current = null;
        ro.disconnect();
        themeObserver.disconnect();
      };
    }

    staticRedrawRef.current = null;
    let rafId = 0;
    let lastTime = performance.now();
    const startTime = lastTime;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      drawFrame(dt, (now - startTime) / 1000);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      themeObserver.disconnect();
    };
  }, [isInView, reduced, state]);

  if (state !== "ready") {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Initializing duplex audio pipeline…"
              : state === "error"
                ? "Audio stream disconnected"
                : "No voice session active"
          }
          detail={
            state === "error"
              ? "WebRTC voice transport lost heartbeat. Retry to rebind audio capture."
              : state === "empty"
                ? "Start a voice session to monitor harmonic waveform resonance."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const profile = MODE_PROFILES[activeMode];
  const modeAccent = getModeAccentCss(activeMode, isMuted);
  const ModeIcon =
    activeMode === "listening"
      ? Mic
      : activeMode === "thinking"
        ? Brain
        : activeMode === "speaking"
          ? Volume2
          : Radio;

  return (
    <ProShell
      className={`@container flex h-full max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      <div ref={shellRef} className="flex min-h-0 flex-1 flex-col">
        {/* Top Bar */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <div
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--surface)]"
              style={{ color: modeAccent }}
            >
              <AudioLines size={13} aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
                {title}
              </h3>
              <p className="truncate font-mono text-[10px] text-[var(--muted)]">
                {isMuted ? "Microphone Muted · TX paused" : profile.telemetry}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <AnimatePresence mode="wait">
              {bargeFlash ? (
                <motion.span
                  key="barge-badge"
                  initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
                  transition={snappy}
                  role="status"
                  className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold"
                  style={{
                    color: "color-mix(in srgb, #10b981 68%, var(--fg))",
                    backgroundColor:
                      "color-mix(in srgb, #10b981 14%, transparent)",
                    borderColor:
                      "color-mix(in srgb, #10b981 36%, transparent)",
                  }}
                >
                  Interrupted #{bargeCount}
                </motion.span>
              ) : (
                <motion.span
                  key="mode-badge"
                  initial={reduced ? { opacity: 1 } : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold"
                  style={{ color: modeAccent }}
                >
                  <ModeIcon size={10} aria-hidden="true" />
                  <span>{isMuted ? "Muted" : profile.label}</span>
                </motion.span>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Center Acoustic Stage */}
        <div className="relative flex min-h-[118px] flex-1 flex-col items-center justify-center overflow-hidden px-3 py-2">
          <motion.div
            ref={canvasWrapRef}
            key={bargeCount}
            initial={
              bargeCount > 0 && !reduced ? { scale: 0.93 } : false
            }
            animate={{ scale: 1 }}
            transition={spring}
            className="relative h-full min-h-[104px] w-full max-w-[340px]"
          >
            <canvas
              ref={canvasRef}
              aria-label={`Voice resonator waveform currently in ${isMuted ? "muted" : activeMode} state`}
              className="block h-full w-full"
            />
            {/* Center Mode Glyph Overlay */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-hi)] bg-[var(--surface)]/85 backdrop-blur-xs"
                style={{ color: modeAccent }}
              >
                {isMuted ? (
                  <MicOff size={14} aria-hidden="true" />
                ) : (
                  <Waves size={14} aria-hidden="true" />
                )}
              </div>
            </div>
          </motion.div>

          {/* 12-Band Live Frequency Analyzer */}
          <div
            className="mt-1 flex h-6 w-full max-w-[240px] items-end justify-center gap-1"
            aria-hidden="true"
          >
            {Array.from({ length: BAND_COUNT }).map((_, i) => (
              <div
                key={i}
                className="flex h-full flex-1 items-end overflow-hidden rounded-full bg-[var(--surface-3)]/65"
              >
                <div
                  ref={(el) => {
                    bandBarRefs.current[i] = el;
                  }}
                  style={{
                    transform: `scaleY(${profile.staticBands[i] ?? 0.2})`,
                    transformOrigin: "bottom",
                    backgroundColor: isMuted
                      ? "var(--muted-2)"
                      : activeMode === "speaking"
                        ? "var(--accent)"
                        : activeMode === "listening"
                          ? "#10b981"
                          : activeMode === "thinking"
                            ? "#d97706"
                            : "var(--muted)",
                  }}
                  className="h-full w-full rounded-full will-change-transform"
                />
              </div>
            ))}
          </div>

          <p className="mt-1 max-w-sm truncate text-center text-[10.5px] text-[var(--muted)]">
            {transcriptHint ?? profile.caption}
          </p>
        </div>

        {/* Bottom Control Dock */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-2">
          {/* 4-State Mode Switcher */}
          <div
            role="radiogroup"
            aria-label="Voice resonator state"
            className="inline-flex items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] p-0.5"
          >
            {MODE_ORDER.map((m) => {
              const isSelected = activeMode === m;
              return (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={disabled}
                  onClick={() => setActiveMode(m)}
                  className={`relative rounded-lg px-2 py-1 text-[10.5px] font-medium transition-colors ${
                    isSelected
                      ? "text-[var(--fg)]"
                      : "text-[var(--muted)] hover:text-[var(--fg-2)]"
                  } disabled:cursor-not-allowed`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId={`${uid}-voice-mode-pill`}
                      transition={spring}
                      className="pointer-events-none absolute inset-0 rounded-lg border border-[var(--border-hi)] bg-[var(--surface-2)]"
                    />
                  )}
                  <span className="relative z-10">{MODE_PROFILES[m].label}</span>
                </button>
              );
            })}
          </div>

          {/* Mute + Barge-In Interrupt */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-pressed={isMuted}
              disabled={disabled}
              onClick={() => setIsMuted((prev) => !prev)}
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-[10.5px] font-medium transition-colors ${
                isMuted
                  ? "border-rose-500/40 bg-rose-500/12 text-rose-500"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-2)] hover:border-[var(--border-hi)]"
              } disabled:cursor-not-allowed`}
            >
              {isMuted ? (
                <MicOff size={11} aria-hidden="true" />
              ) : (
                <Mic size={11} aria-hidden="true" />
              )}
              <span>{isMuted ? "Unmute" : "Mute"}</span>
            </button>

            <motion.button
              type="button"
              disabled={disabled}
              whileTap={reduced ? undefined : { scale: 0.94 }}
              transition={snappy}
              onClick={handleBargeIn}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--accent)]/45 bg-[var(--accent)] px-2.5 py-1 text-[10.5px] font-semibold text-[var(--accent-fg)] shadow-xs transition hover:brightness-110 disabled:cursor-not-allowed"
            >
              <Hand size={11} aria-hidden="true" />
              <span>Barge-In</span>
            </motion.button>
          </div>
        </div>
      </div>
    </ProShell>
  );
}
