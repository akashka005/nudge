"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { motion } from "motion/react";
import {
  ArrowUpRight,
  Check,
  Pause,
  Play,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useInViewActive,
  useProMotion,
} from "./_shared/motion";

export type AuroraPaletteId = "solar" | "polar" | "obsidian";

export interface AuroraPaletteConfig {
  id: AuroraPaletteId;
  label: string;
  swatch: string;
  /** RGB triplets normalized to [0, 1] for Dark mode GLSL uniforms */
  darkBg: [number, number, number];
  darkColorA: [number, number, number];
  darkColorB: [number, number, number];
  darkColorC: [number, number, number];
  /** RGB triplets normalized to [0, 1] for Light mode GLSL uniforms */
  lightBg: [number, number, number];
  lightColorA: [number, number, number];
  lightColorB: [number, number, number];
  lightColorC: [number, number, number];
  /** Graceful pure-CSS fallback gradients */
  cssDark: string;
  cssLight: string;
}

export interface ProWebglAuroraHeroProps {
  eyebrow?: string;
  headline?: string;
  subheadline?: string;
  primaryCtaLabel?: string;
  secondaryCtaLabel?: string;
  palette?: AuroraPaletteId;
  defaultPalette?: AuroraPaletteId;
  onPaletteChange?: (palette: AuroraPaletteId) => void;
  playing?: boolean;
  defaultPlaying?: boolean;
  onPlayingChange?: (playing: boolean) => void;
  onPrimaryAction?: (palette: AuroraPaletteId) => void;
  onSecondaryAction?: (palette: AuroraPaletteId) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

export const AURORA_PALETTES: Record<AuroraPaletteId, AuroraPaletteConfig> = {
  solar: {
    id: "solar",
    label: "Solar",
    swatch: "#f75001",
    darkBg: [0.035, 0.032, 0.04],
    darkColorA: [0.97, 0.31, 0.01],
    darkColorB: [1.0, 0.58, 0.16],
    darkColorC: [0.76, 0.16, 0.34],
    lightBg: [0.976, 0.968, 0.96],
    lightColorA: [0.97, 0.36, 0.08],
    lightColorB: [1.0, 0.68, 0.34],
    lightColorC: [0.91, 0.42, 0.5],
    cssDark:
      "radial-gradient(110% 80% at 20% 25%, rgba(247,80,1,0.42), transparent 58%), radial-gradient(95% 75% at 82% 22%, rgba(255,154,60,0.34), transparent 56%), radial-gradient(90% 80% at 52% 88%, rgba(194,41,87,0.28), transparent 62%), #09080a",
    cssLight:
      "radial-gradient(110% 80% at 20% 25%, rgba(247,80,1,0.22), transparent 58%), radial-gradient(95% 75% at 82% 22%, rgba(255,154,60,0.22), transparent 56%), radial-gradient(90% 80% at 52% 88%, rgba(232,107,128,0.16), transparent 62%), #faf7f5",
  },
  polar: {
    id: "polar",
    label: "Polar",
    swatch: "#06b6d4",
    darkBg: [0.025, 0.042, 0.058],
    darkColorA: [0.04, 0.72, 0.84],
    darkColorB: [0.07, 0.78, 0.56],
    darkColorC: [0.22, 0.42, 0.96],
    lightBg: [0.955, 0.976, 0.985],
    lightColorA: [0.04, 0.65, 0.78],
    lightColorB: [0.08, 0.72, 0.54],
    lightColorC: [0.28, 0.48, 0.94],
    cssDark:
      "radial-gradient(110% 80% at 18% 24%, rgba(6,182,212,0.42), transparent 58%), radial-gradient(95% 75% at 80% 26%, rgba(16,185,129,0.34), transparent 56%), radial-gradient(90% 80% at 50% 88%, rgba(59,130,246,0.30), transparent 60%), #060b0f",
    cssLight:
      "radial-gradient(110% 80% at 18% 24%, rgba(6,182,212,0.20), transparent 58%), radial-gradient(95% 75% at 80% 26%, rgba(16,185,129,0.19), transparent 56%), radial-gradient(90% 80% at 50% 88%, rgba(59,130,246,0.16), transparent 60%), #f4f9fb",
  },
  obsidian: {
    id: "obsidian",
    label: "Obsidian",
    swatch: "#a1a1aa",
    darkBg: [0.032, 0.032, 0.038],
    darkColorA: [0.84, 0.85, 0.9],
    darkColorB: [0.46, 0.49, 0.58],
    darkColorC: [0.97, 0.31, 0.01],
    lightBg: [0.965, 0.966, 0.975],
    lightColorA: [0.36, 0.38, 0.46],
    lightColorB: [0.58, 0.6, 0.68],
    lightColorC: [0.97, 0.34, 0.06],
    cssDark:
      "radial-gradient(110% 80% at 22% 24%, rgba(214,217,230,0.24), transparent 56%), radial-gradient(90% 70% at 78% 30%, rgba(120,126,148,0.28), transparent 58%), radial-gradient(85% 75% at 55% 86%, rgba(247,80,1,0.24), transparent 60%), #08080a",
    cssLight:
      "radial-gradient(110% 80% at 22% 24%, rgba(100,104,120,0.18), transparent 56%), radial-gradient(90% 70% at 78% 30%, rgba(145,150,170,0.18), transparent 58%), radial-gradient(85% 75% at 55% 86%, rgba(247,80,1,0.15), transparent 60%), #f6f6f9",
  },
};

const PALETTE_ORDER: AuroraPaletteId[] = ["solar", "polar", "obsidian"];

const VERTEX_SHADER_SOURCE = `
  attribute vec2 a_position;
  void main() {
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

/**
 * Layered volumetric northern-lights ribbon shader with domain-warped
 * harmonic curtains, subtle pointer-reactive turbulence, and dithering.
 */
const FRAGMENT_SHADER_SOURCE = `
  precision mediump float;

  uniform vec2 u_resolution;
  uniform float u_time;
  uniform vec2 u_pointer;
  uniform float u_pointerEnergy;
  uniform float u_isLight;
  uniform vec3 u_bg;
  uniform vec3 u_colorA;
  uniform vec3 u_colorB;
  uniform vec3 u_colorC;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float waveNoise(vec2 p) {
    return sin(p.x) * cos(p.y) * 0.5 + 0.5;
  }

  float auroraRibbon(vec2 uv, float t, float freq, float phase, float lift, float width, vec2 ptr) {
    vec2 dp = uv - ptr;
    float dist = length(dp);
    float swirl = exp(-dist * 3.1) * (0.14 + 0.12 * u_pointerEnergy);
    float warp = sin(uv.x * freq * 1.15 + t * 0.65 + phase) * 0.14
               + cos(uv.x * freq * 2.15 - t * 0.45 + phase * 1.7) * 0.075
               + sin(uv.x * freq * 3.6 + t * 0.95 - phase * 0.6) * 0.032
               + swirl * sin(dist * 9.0 - t * 2.2 + phase);

    float ridge = lift + warp;
    float delta = uv.y - ridge;
    // Asymmetric curtain: razor-bright lower edge fading upward into sky silk
    float below = exp(-pow(max(-delta, 0.0) / (width * 0.42), 2.0));
    float above = exp(-pow(max(delta, 0.0) / (width * 1.65), 1.65));
    float curtain = mix(above, below, step(delta, 0.0));

    // Fine vertical aurora striations along the silk curtain
    float striation = 0.72 + 0.28 * sin(uv.x * (18.0 + freq * 4.0) + t * 1.15 + phase * 3.1)
                    * waveNoise(vec2(uv.x * 6.5 - t * 0.4, uv.y * 2.5 + phase));
    return curtain * striation;
  }

  void main() {
    vec2 uv = gl_FragCoord.xy / max(u_resolution, vec2(1.0));
    float aspect = u_resolution.x / max(u_resolution.y, 1.0);
    vec2 p = vec2((uv.x - 0.5) * min(aspect, 1.9) + 0.5, uv.y);
    vec2 ptr = vec2((u_pointer.x - 0.5) * min(aspect, 1.9) + 0.5, 1.0 - u_pointer.y);

    float t = u_time;

    float r1 = auroraRibbon(p, t * 0.85, 2.35, 0.2, 0.58, 0.19, ptr);
    float r2 = auroraRibbon(p, t * 1.05, 3.10, 2.1, 0.42, 0.22, ptr);
    float r3 = auroraRibbon(p, t * 0.72, 1.85, 4.4, 0.70, 0.25, ptr);

    // Subtle pointer specular halo
    float ptrDist = length(p - ptr);
    float ptrGlow = exp(-ptrDist * 3.8) * (0.14 + 0.22 * u_pointerEnergy);

    vec3 ribbonLight = u_colorA * r1 * 0.88
                     + u_colorB * r2 * 0.72
                     + u_colorC * r3 * 0.56
                     + mix(u_colorA, u_colorB, 0.5) * ptrGlow;

    // Gentle vignette & atmospheric depth
    float edgeFade = smoothstep(1.18, 0.18, length((uv - 0.5) * vec2(1.15, 1.35)));
    vec3 col;

    if (u_isLight > 0.5) {
      // Watercolor prismatic light mode: blend ribbons softly onto architectural alabaster
      float intensity = clamp((r1 * 0.55 + r2 * 0.46 + r3 * 0.38 + ptrGlow * 0.75) * (0.42 + 0.48 * edgeFade), 0.0, 0.62);
      vec3 normTint = ribbonLight / max(r1 + r2 + r3 + ptrGlow + 0.35, 0.35);
      col = mix(u_bg, mix(u_bg, normTint, 0.82), intensity);
    } else {
      // Luminous dark mode: additive silk emission with soft shoulder roll-off
      vec3 lit = u_bg + ribbonLight * (0.48 + 0.58 * edgeFade);
      col = lit / (vec3(1.0) + lit * 0.22);
    }

    // Subtle film-grain dithering prevents gradient banding
    float grain = (hash21(gl_FragCoord.xy + fract(t * 11.7)) - 0.5) * (u_isLight > 0.5 ? 0.012 : 0.018);
    col = clamp(col + grain, 0.0, 1.0);

    gl_FragColor = vec4(col, 1.0);
  }
`;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function readIsLightTheme(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset.theme === "light";
}

function lerpVec3(
  out: [number, number, number],
  target: [number, number, number],
  factor: number,
) {
  out[0] += (target[0] - out[0]) * factor;
  out[1] += (target[1] - out[1]) * factor;
  out[2] += (target[2] - out[2]) * factor;
}

export function ProWebglAuroraHero({
  eyebrow = "GLSL ENGINE · REAL-TIME SHADER",
  headline = "Interfaces forged in liquid light.",
  subheadline = "Hardware-accelerated aurora ribbons, pointer-reactive fluid harmonics, and zero-jank editorial typography built for flagship product launches.",
  primaryCtaLabel = "Start Building",
  secondaryCtaLabel = "Uniforms",
  palette,
  defaultPalette = "solar",
  onPaletteChange,
  playing,
  defaultPlaying = true,
  onPlayingChange,
  onPrimaryAction,
  onSecondaryAction,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProWebglAuroraHeroProps) {
  const uid = useId();
  const { spring, snappy, reduced } = useProMotion();

  const shellRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const telemetryRef = useRef<HTMLSpanElement | null>(null);
  const rendererBadgeRef = useRef<HTMLSpanElement | null>(null);
  const cssFallbackRef = useRef<HTMLDivElement | null>(null);

  const isInView = useInViewActive(shellRef, "120px");

  const [activePalette, setActivePalette] = useControllable<AuroraPaletteId>(
    palette,
    defaultPalette,
    onPaletteChange,
  );
  const [isPlaying, setIsPlaying] = useControllable<boolean>(
    playing,
    defaultPlaying,
    onPlayingChange,
  );

  const [showUniforms, setShowUniforms] = useState(false);
  const [ctaConfirmed, setCtaConfirmed] = useState(false);
  const ctaTimerRef = useRef<number | null>(null);

  // Live mutable physics/uniform state kept in ref so 60fps loop triggers zero React re-renders
  const simRef = useRef<{
    palette: AuroraPaletteId;
    playing: boolean;
    inView: boolean;
    reduced: boolean;
    isLight: boolean;
    time: number;
    targetPtrX: number;
    targetPtrY: number;
    ptrX: number;
    ptrY: number;
    ptrEnergy: number;
    bg: [number, number, number];
    colorA: [number, number, number];
    colorB: [number, number, number];
    colorC: [number, number, number];
    lightMix: number;
    requestRedraw: (() => void) | null;
  }>({
    palette: activePalette,
    playing: isPlaying,
    inView: isInView,
    reduced,
    isLight: false,
    time: 2.4,
    targetPtrX: 0.56,
    targetPtrY: 0.42,
    ptrX: 0.56,
    ptrY: 0.42,
    ptrEnergy: 0.15,
    bg: [...AURORA_PALETTES[activePalette].darkBg],
    colorA: [...AURORA_PALETTES[activePalette].darkColorA],
    colorB: [...AURORA_PALETTES[activePalette].darkColorB],
    colorC: [...AURORA_PALETTES[activePalette].darkColorC],
    lightMix: 0,
    requestRedraw: null,
  });

  // Keep ref synchronized with React props/state
  useEffect(() => {
    simRef.current.palette = activePalette;
    simRef.current.playing = isPlaying;
    simRef.current.inView = isInView;
    simRef.current.reduced = reduced;

    // Update fallback CSS backdrop immediately on palette change
    const fb = cssFallbackRef.current;
    if (fb) {
      const cfg = AURORA_PALETTES[activePalette];
      fb.style.background = simRef.current.isLight ? cfg.cssLight : cfg.cssDark;
    }
    simRef.current.requestRedraw?.();
  }, [activePalette, isPlaying, isInView, reduced]);

  // Clear CTA confirmation timer on unmount
  useEffect(() => {
    return () => {
      if (ctaTimerRef.current !== null) {
        window.clearTimeout(ctaTimerRef.current);
      }
    };
  }, []);

  // Main WebGL setup & RAF loop
  useEffect(() => {
    if (state !== "ready") return;
    const canvas = canvasRef.current;
    const host = shellRef.current;
    if (!canvas || !host) return;
    const sim = simRef.current;

    const initialLight = readIsLightTheme();
    sim.isLight = initialLight;
    sim.lightMix = initialLight ? 1 : 0;
    const initCfg = AURORA_PALETTES[sim.palette];
    sim.bg = [
      ...(initialLight ? initCfg.lightBg : initCfg.darkBg),
    ];
    sim.colorA = [
      ...(initialLight ? initCfg.lightColorA : initCfg.darkColorA),
    ];
    sim.colorB = [
      ...(initialLight ? initCfg.lightColorB : initCfg.darkColorB),
    ];
    sim.colorC = [
      ...(initialLight ? initCfg.lightColorC : initCfg.darkColorC),
    ];

    if (cssFallbackRef.current) {
      cssFallbackRef.current.style.background = initialLight
        ? initCfg.cssLight
        : initCfg.cssDark;
    }

    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "low-power",
      preserveDrawingBuffer: false,
    });

    if (!gl) {
      canvas.style.opacity = "0";
      if (rendererBadgeRef.current) {
        rendererBadgeRef.current.textContent = "CSS AURORA";
      }
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SOURCE);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SOURCE);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      canvas.style.opacity = "0";
      if (rendererBadgeRef.current) {
        rendererBadgeRef.current.textContent = "CSS AURORA";
      }
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      canvas.style.opacity = "0";
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);

    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      canvas.style.opacity = "0";
      return;
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const aPos = gl.getAttribLocation(program, "a_position");
    const uResolution = gl.getUniformLocation(program, "u_resolution");
    const uTime = gl.getUniformLocation(program, "u_time");
    const uPointer = gl.getUniformLocation(program, "u_pointer");
    const uPointerEnergy = gl.getUniformLocation(program, "u_pointerEnergy");
    const uIsLight = gl.getUniformLocation(program, "u_isLight");
    const uBg = gl.getUniformLocation(program, "u_bg");
    const uColorA = gl.getUniformLocation(program, "u_colorA");
    const uColorB = gl.getUniformLocation(program, "u_colorB");
    const uColorC = gl.getUniformLocation(program, "u_colorC");

    let width = 1;
    let height = 1;
    let rafId = 0;
    let lastTs = 0;
    let destroyed = false;

    const resize = () => {
      if (destroyed) return;
      const rect = host.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, Math.round(rect.width * dpr));
      height = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
    };

    const drawFrame = (snapImmediate: boolean) => {
      if (destroyed) return;
      const s = simRef.current;
      const cfg = AURORA_PALETTES[s.palette];
      const targetBg = s.isLight ? cfg.lightBg : cfg.darkBg;
      const targetA = s.isLight ? cfg.lightColorA : cfg.darkColorA;
      const targetB = s.isLight ? cfg.lightColorB : cfg.darkColorB;
      const targetC = s.isLight ? cfg.lightColorC : cfg.darkColorC;
      const blend = snapImmediate ? 1 : 0.085;

      lerpVec3(s.bg, targetBg, blend);
      lerpVec3(s.colorA, targetA, blend);
      lerpVec3(s.colorB, targetB, blend);
      lerpVec3(s.colorC, targetC, blend);
      const targetLight = s.isLight ? 1 : 0;
      s.lightMix += (targetLight - s.lightMix) * (snapImmediate ? 1 : 0.14);

      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

      gl.uniform2f(uResolution, width, height);
      gl.uniform1f(uTime, s.time);
      gl.uniform2f(uPointer, s.ptrX, s.ptrY);
      gl.uniform1f(uPointerEnergy, s.ptrEnergy);
      gl.uniform1f(uIsLight, s.lightMix);
      gl.uniform3f(uBg, s.bg[0], s.bg[1], s.bg[2]);
      gl.uniform3f(uColorA, s.colorA[0], s.colorA[1], s.colorA[2]);
      gl.uniform3f(uColorB, s.colorB[0], s.colorB[1], s.colorB[2]);
      gl.uniform3f(uColorC, s.colorC[0], s.colorC[1], s.colorC[2]);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      canvas.style.opacity = "1";

      if (telemetryRef.current) {
        telemetryRef.current.textContent = `u_ptr(${s.ptrX.toFixed(2)}, ${s.ptrY.toFixed(2)}) · t=${s.time.toFixed(1)}s`;
      }
    };

    const tick = (ts: number) => {
      rafId = 0;
      if (destroyed) return;
      const s = simRef.current;

      const dt = lastTs === 0 ? 0.016 : Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      if (s.playing && !s.reduced) {
        s.time += dt;
      }

      // Smoothly damp pointer uniforms
      const dx = s.targetPtrX - s.ptrX;
      const dy = s.targetPtrY - s.ptrY;
      s.ptrX += dx * 0.11;
      s.ptrY += dy * 0.11;
      const speed = Math.hypot(dx, dy);
      s.ptrEnergy = Math.max(0.08, Math.min(1, s.ptrEnergy * 0.94 + speed * 3.4));

      drawFrame(s.reduced);

      const shouldContinue = s.inView && s.playing && !s.reduced;
      if (shouldContinue) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        lastTs = 0;
      }
    };

    const kick = () => {
      if (destroyed) return;
      const s = simRef.current;
      if (rendererBadgeRef.current) {
        rendererBadgeRef.current.textContent = s.reduced
          ? "GLSL · STATIC"
          : s.playing
            ? "GLSL · 60FPS"
            : "GLSL · PAUSED";
      }
      if (!s.inView) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        return;
      }
      if (s.reduced || !s.playing) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        drawFrame(true);
        return;
      }
      if (!rafId) {
        lastTs = 0;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    simRef.current.requestRedraw = kick;

    resize();
    kick();

    const ro = new ResizeObserver(() => {
      resize();
      drawFrame(simRef.current.reduced || !simRef.current.playing);
    });
    ro.observe(host);

    const mo = new MutationObserver(() => {
      const nextLight = readIsLightTheme();
      if (nextLight !== simRef.current.isLight) {
        simRef.current.isLight = nextLight;
        const cfg = AURORA_PALETTES[simRef.current.palette];
        if (cssFallbackRef.current) {
          cssFallbackRef.current.style.background = nextLight
            ? cfg.cssLight
            : cfg.cssDark;
        }
        drawFrame(simRef.current.reduced || !simRef.current.playing);
      }
    });
    mo.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });

    const handleContextLost = (ev: Event) => {
      ev.preventDefault();
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      canvas.style.opacity = "0";
      if (rendererBadgeRef.current) {
        rendererBadgeRef.current.textContent = "CSS AURORA";
      }
    };
    canvas.addEventListener("webglcontextlost", handleContextLost);

    return () => {
      destroyed = true;
      sim.requestRedraw = null;
      if (rafId) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      mo.disconnect();
      canvas.removeEventListener("webglcontextlost", handleContextLost);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [state]);

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (disabled) return;
      const el = shellRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      simRef.current.targetPtrX = nx;
      simRef.current.targetPtrY = ny;
      simRef.current.ptrEnergy = Math.min(1, simRef.current.ptrEnergy + 0.14);
      if (!simRef.current.playing || simRef.current.reduced) {
        simRef.current.ptrX = nx;
        simRef.current.ptrY = ny;
        simRef.current.requestRedraw?.();
      }
    },
    [disabled],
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
          PALETTE_ORDER[(idx - 1 + PALETTE_ORDER.length) % PALETTE_ORDER.length],
        );
      }
    },
    [activePalette, disabled, setActivePalette],
  );

  const handlePrimaryClick = useCallback(() => {
    if (disabled) return;
    setCtaConfirmed(true);
    onPrimaryAction?.(activePalette);
    if (ctaTimerRef.current !== null) {
      window.clearTimeout(ctaTimerRef.current);
    }
    ctaTimerRef.current = window.setTimeout(() => {
      setCtaConfirmed(false);
    }, 1800);
  }, [activePalette, disabled, onPrimaryAction]);

  const handleSecondaryClick = useCallback(() => {
    if (disabled) return;
    setShowUniforms((prev) => !prev);
    onSecondaryAction?.(activePalette);
  }, [activePalette, disabled, onSecondaryAction]);

  const activePaletteCfg = useMemo(
    () => AURORA_PALETTES[activePalette],
    [activePalette],
  );

  if (state !== "ready") {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Compiling GLSL aurora fragment shader…"
              : state === "error"
                ? "Shader pipeline unavailable"
                : "No aurora hero scene configured"
          }
          detail={
            state === "error"
              ? "The graphics context could not initialize. Retry or switch to fallback rendering."
              : state === "empty"
                ? "Provide headline content and a palette preset to render the hero."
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
      <div
        ref={shellRef}
        onPointerMove={handlePointerMove}
        aria-label="WebGL Aurora Shader Hero"
        className="relative flex h-full min-h-[280px] w-full flex-1 flex-col justify-between overflow-hidden"
      >
        {/* Pure-CSS Aurora Fallback Layer (instant zero-flash & WebGL fallback) */}
        <div
          ref={cssFallbackRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-[background] duration-500"
          style={{ background: activePaletteCfg.cssDark }}
        />

        {/* Genuine Hardware-Accelerated WebGL Fragment Shader Canvas */}
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-0 transition-opacity duration-300"
        />

        {/* Architectural subtle dot texture & bottom readability scrim */}
        <div
          aria-hidden="true"
          className="dot-grid-bg pointer-events-none absolute inset-0 opacity-35"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-[var(--surface)]/80 via-[var(--surface)]/30 to-transparent"
        />

        {/* Top Shader Control Strip */}
        <header className="relative z-10 flex flex-wrap items-center justify-between gap-2 px-3 pt-3 @[540px]:px-6 @[540px]:pt-5">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hi)] bg-[var(--pill-bg)] px-2.5 py-1 backdrop-blur-md">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full transition-colors"
              style={{
                backgroundColor:
                  isPlaying && !reduced ? activePaletteCfg.swatch : "var(--muted)",
              }}
            />
            <span
              ref={rendererBadgeRef}
              className="font-mono text-[9.5px] font-semibold tracking-wider text-[var(--fg-2)]"
            >
              {reduced ? "GLSL · STATIC" : isPlaying ? "GLSL · 60FPS" : "GLSL · PAUSED"}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Palette Segmented Switcher */}
            <div
              role="radiogroup"
              aria-label="Aurora shader color palette"
              onKeyDown={handlePaletteKeyDown}
              className="inline-flex items-center rounded-full border border-[var(--border-hi)] bg-[var(--pill-bg)] p-0.5 backdrop-blur-md"
            >
              {PALETTE_ORDER.map((pid) => {
                const cfg = AURORA_PALETTES[pid];
                const selected = activePalette === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={disabled}
                    onClick={() => setActivePalette(pid)}
                    className={`relative inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10.5px] font-medium transition-colors @[540px]:px-3 @[540px]:text-[11px] ${
                      selected
                        ? "text-[var(--fg)]"
                        : "text-[var(--muted)] hover:text-[var(--fg-2)]"
                    } disabled:cursor-not-allowed`}
                  >
                    {selected && (
                      <motion.span
                        layoutId={`${uid}-palette-pill`}
                        transition={spring}
                        className="absolute inset-0 rounded-full border border-[var(--border-hi)] bg-[var(--surface-3)]/90 shadow-xs"
                      />
                    )}
                    <span
                      aria-hidden="true"
                      className="relative z-10 h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: cfg.swatch }}
                    />
                    <span className="relative z-10">{cfg.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Play / Pause Shader Button */}
            <motion.button
              type="button"
              disabled={disabled || reduced}
              aria-pressed={!isPlaying}
              aria-label={isPlaying ? "Pause aurora shader" : "Play aurora shader"}
              title={
                reduced
                  ? "Static frame active (prefers-reduced-motion)"
                  : isPlaying
                    ? "Pause shader"
                    : "Resume shader"
              }
              whileTap={disabled || reduced ? undefined : { scale: 0.94 }}
              transition={snappy}
              onClick={() => setIsPlaying((prev) => !prev)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-[var(--border-hi)] bg-[var(--pill-bg)] text-[var(--fg)] backdrop-blur-md transition hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isPlaying && !reduced ? (
                <Pause size={12} aria-hidden="true" />
              ) : (
                <Play size={12} aria-hidden="true" />
              )}
            </motion.button>
          </div>
        </header>

        {/* Editorial Hero Content */}
        <div className="relative z-10 my-auto flex flex-col items-start gap-3 px-3.5 py-4 @[540px]:gap-4 @[540px]:px-8 @[540px]:py-8 @[900px]:max-w-3xl @[900px]:px-12">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hi)] bg-[var(--pill-bg)] px-2.5 py-0.5 text-[10px] font-semibold tracking-wide text-[var(--fg-2)] backdrop-blur-md">
            <Sparkles
              size={11}
              aria-hidden="true"
              style={{ color: activePaletteCfg.swatch }}
            />
            <span>{eyebrow}</span>
          </div>

          <h2 className="max-w-[18ch] text-[22px] font-semibold leading-[1.05] tracking-[-0.035em] text-[var(--fg)] @[420px]:text-[28px] @[640px]:text-[40px] @[960px]:text-[52px]">
            {headline}
          </h2>

          <p className="max-w-[52ch] text-[12px] leading-relaxed text-[var(--fg-2)] @[540px]:text-[14px] @[900px]:text-[15.5px]">
            {subheadline}
          </p>

          {/* CTA Cluster */}
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <motion.button
              type="button"
              disabled={disabled}
              whileHover={disabled ? undefined : { y: -1 }}
              whileTap={disabled ? undefined : { scale: 0.97 }}
              transition={snappy}
              onClick={handlePrimaryClick}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-4 py-2 text-[12px] font-semibold text-[var(--accent-fg)] shadow-sm transition hover:brightness-110 disabled:cursor-not-allowed @[540px]:px-5 @[540px]:py-2.5 @[540px]:text-[13px]"
            >
              {ctaConfirmed ? (
                <>
                  <Check size={13} aria-hidden="true" />
                  <span>Workspace Ready</span>
                </>
              ) : (
                <>
                  <span>{primaryCtaLabel}</span>
                  <ArrowUpRight size={13} aria-hidden="true" />
                </>
              )}
            </motion.button>

            <motion.button
              type="button"
              disabled={disabled}
              aria-expanded={showUniforms}
              whileHover={disabled ? undefined : { y: -1 }}
              whileTap={disabled ? undefined : { scale: 0.97 }}
              transition={snappy}
              onClick={handleSecondaryClick}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hi)] bg-[var(--pill-bg)] px-3.5 py-2 text-[12px] font-medium text-[var(--fg)] backdrop-blur-md transition hover:border-[var(--fg-2)]/40 disabled:cursor-not-allowed @[540px]:px-4 @[540px]:py-2.5 @[540px]:text-[13px]"
            >
              <SlidersHorizontal size={12} aria-hidden="true" />
              <span>{secondaryCtaLabel}</span>
            </motion.button>
          </div>
        </div>

        {/* Bottom Live Uniform Telemetry Strip */}
        <footer className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--pill-bg)] px-3.5 py-2 backdrop-blur-md @[540px]:px-6">
          <div className="flex items-center gap-2 text-[10.5px] text-[var(--muted)]">
            <span className="font-mono font-semibold text-[var(--fg-2)]">
              {activePaletteCfg.label.toUpperCase()}
            </span>
            <span aria-hidden="true">·</span>
            <span className="hidden @[400px]:inline">
              Move pointer to warp aurora harmonics
            </span>
            <span className="@[400px]:hidden">Pointer-reactive GLSL</span>
          </div>

          <span
            ref={telemetryRef}
            className="font-mono text-[10px] tabular-nums text-[var(--muted)]"
          >
            u_ptr(0.56, 0.42) · t=2.4s
          </span>
        </footer>

        {/* Optional Uniform Inspector Popover */}
        {showUniforms && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={spring}
            role="region"
            aria-label="Active GLSL uniform values"
            className="absolute right-3 bottom-11 z-20 w-56 rounded-xl border border-[var(--border-hi)] bg-[var(--surface)]/95 p-3 shadow-xl backdrop-blur-xl @[540px]:right-6 @[540px]:bottom-12"
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[10px] font-semibold tracking-wider text-[var(--fg)]">
                SHADER UNIFORMS
              </span>
              <span className="rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono text-[9px] font-semibold text-[var(--accent)]">
                3 RIBBONS
              </span>
            </div>
            <dl className="space-y-1.5 font-mono text-[10px]">
              <div className="flex items-center justify-between text-[var(--muted)]">
                <dt>u_palette</dt>
                <dd className="text-[var(--fg)]">&quot;{activePalette}&quot;</dd>
              </div>
              <div className="flex items-center justify-between text-[var(--muted)]">
                <dt>u_colorA</dt>
                <dd className="inline-flex items-center gap-1.5 text-[var(--fg)]">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: activePaletteCfg.swatch }}
                  />
                  {activePaletteCfg.swatch}
                </dd>
              </div>
              <div className="flex items-center justify-between text-[var(--muted)]">
                <dt>u_dither</dt>
                <dd className="text-[var(--fg)]">hash21(frag)</dd>
              </div>
              <div className="flex items-center justify-between text-[var(--muted)]">
                <dt>u_state</dt>
                <dd className="text-[var(--fg)]">
                  {reduced ? "static" : isPlaying ? "streaming" : "paused"}
                </dd>
              </div>
            </dl>
          </motion.div>
        )}
      </div>
    </ProShell>
  );
}

export default ProWebglAuroraHero;
