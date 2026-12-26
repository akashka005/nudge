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
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Palette,
  Plus,
  Trash2,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type GradientType = "linear" | "radial" | "conic";

export interface GradientStop {
  id: string;
  color: string;
  position: number;
}

export interface GradientValue {
  type: GradientType;
  angle: number;
  stops: GradientStop[];
}

export type WcagRating = "AAA" | "AA" | "AA Large" | "Fail";

export interface StopContrastResult {
  stopId: string;
  color: string;
  position: number;
  onWhite: { ratio: number; rating: WcagRating };
  onObsidian: { ratio: number; rating: WcagRating };
}

export interface ProGradientContrastStudioProps {
  value?: GradientValue;
  defaultValue?: GradientValue;
  onChange?: (next: GradientValue) => void;
  onCopyCss?: (css: string) => void;
  title?: string;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

const WHITE_HEX = "#ffffff";
const OBSIDIAN_HEX = "#09090b";

const DEFAULT_GRADIENT: GradientValue = {
  type: "linear",
  angle: 135,
  stops: [
    { id: "stop-1", color: "#0f172a", position: 0 },
    { id: "stop-2", color: "#4338ca", position: 52 },
    { id: "stop-3", color: "#f75001", position: 100 },
  ],
};

const GRADIENT_PRESETS: readonly { label: string; value: GradientValue }[] = [
  {
    label: "Ember",
    value: DEFAULT_GRADIENT,
  },
  {
    label: "Midnight AAA",
    value: {
      type: "linear",
      angle: 120,
      stops: [
        { id: "p-m1", color: "#09090b", position: 0 },
        { id: "p-m2", color: "#1e1b4b", position: 50 },
        { id: "p-m3", color: "#064e3b", position: 100 },
      ],
    },
  },
  {
    label: "Solar Light",
    value: {
      type: "linear",
      angle: 105,
      stops: [
        { id: "p-s1", color: "#fef3c7", position: 0 },
        { id: "p-s2", color: "#fed7aa", position: 55 },
        { id: "p-s3", color: "#e0e7ff", position: 100 },
      ],
    },
  },
  {
    label: "Prism",
    value: {
      type: "conic",
      angle: 45,
      stops: [
        { id: "p-c1", color: "#0f172a", position: 0 },
        { id: "p-c2", color: "#7c3aed", position: 42 },
        { id: "p-c3", color: "#0ea5e9", position: 76 },
        { id: "p-c4", color: "#0f172a", position: 100 },
      ],
    },
  },
];

const QUICK_SWATCHES = [
  "#09090b",
  "#1e1b4b",
  "#0f766e",
  "#4338ca",
  "#c2410c",
  "#f75001",
  "#eab308",
  "#f8fafc",
] as const;

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function normalizeHex(raw: string): string | null {
  const cleaned = raw.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toLowerCase()}`;
  }
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const [r, g, b] = cleaned.toLowerCase().split("");
    return `#${r}${r}${g}${g}${b}${b}`;
  }
  return null;
}

function hexToRgb(hex: string): [number, number, number] {
  const norm = normalizeHex(hex) ?? "#000000";
  return [
    parseInt(norm.slice(1, 3), 16),
    parseInt(norm.slice(3, 5), 16),
    parseInt(norm.slice(5, 7), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toByte = (n: number) =>
    clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`;
}

function interpolateHex(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return rgbToHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

/** Exact WCAG 2.1 relative luminance calculation. */
export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Exact WCAG 2.1 contrast ratio between two hex colors (1.0 – 21.0). */
export function wcagContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function classifyWcagRatio(ratio: number): WcagRating {
  if (ratio >= 7.0) return "AAA";
  if (ratio >= 4.5) return "AA";
  if (ratio >= 3.0) return "AA Large";
  return "Fail";
}

export function buildGradientCss(value: GradientValue): string {
  const sorted = [...value.stops].sort((a, b) => a.position - b.position);
  const stopsExpr = sorted
    .map((s) => `${s.color} ${Math.round(s.position)}%`)
    .join(", ");

  if (value.type === "radial") {
    return `radial-gradient(circle at 50% 50%, ${stopsExpr})`;
  }
  if (value.type === "conic") {
    return `conic-gradient(from ${Math.round(value.angle)}deg at 50% 50%, ${stopsExpr})`;
  }
  return `linear-gradient(${Math.round(value.angle)}deg, ${stopsExpr})`;
}

function badgeTone(rating: WcagRating) {
  if (rating === "AAA" || rating === "AA") {
    return {
      borderColor: "color-mix(in srgb, #10b981 42%, transparent)",
      background: "color-mix(in srgb, #10b981 14%, transparent)",
      color: "color-mix(in srgb, #10b981 82%, var(--fg))",
    };
  }
  if (rating === "AA Large") {
    return {
      borderColor: "color-mix(in srgb, #f59e0b 45%, transparent)",
      background: "color-mix(in srgb, #f59e0b 14%, transparent)",
      color: "color-mix(in srgb, #f59e0b 84%, var(--fg))",
    };
  }
  return {
    borderColor: "color-mix(in srgb, #ef4444 45%, transparent)",
    background: "color-mix(in srgb, #ef4444 14%, transparent)",
    color: "color-mix(in srgb, #ef4444 82%, var(--fg))",
  };
}

export function ProGradientContrastStudio({
  value,
  defaultValue = DEFAULT_GRADIENT,
  onChange,
  onCopyCss,
  title = "Gradient & WCAG Contrast Studio",
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProGradientContrastStudioProps) {
  const uid = useId();
  const { snappy } = useProMotion();

  const [gradient, setGradient] = useControllable<GradientValue>(
    value,
    defaultValue,
    onChange,
  );

  const [selectedStopId, setSelectedStopId] = useState<string>(
    () => defaultValue.stops[defaultValue.stops.length - 1]?.id ?? "stop-1",
  );
  const [hexDraft, setHexDraft] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const railRef = useRef<HTMLDivElement | null>(null);
  const dialRef = useRef<HTMLDivElement | null>(null);
  const draggingStopIdRef = useRef<string | null>(null);
  const draggingDialRef = useRef(false);
  const stopCounterRef = useRef(10);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const sortedStops = useMemo(
    () => [...gradient.stops].sort((a, b) => a.position - b.position),
    [gradient.stops],
  );

  const activeStop = useMemo(
    () =>
      gradient.stops.find((s) => s.id === selectedStopId) ??
      gradient.stops[0],
    [gradient.stops, selectedStopId],
  );

  const gradientCss = useMemo(() => buildGradientCss(gradient), [gradient]);

  const railCss = useMemo(() => {
    const stopsExpr = sortedStops
      .map((s) => `${s.color} ${Math.round(s.position)}%`)
      .join(", ");
    return `linear-gradient(90deg, ${stopsExpr})`;
  }, [sortedStops]);

  const contrastAudit = useMemo(() => {
    const perStop: StopContrastResult[] = sortedStops.map((stop) => {
      const whiteRatio = wcagContrastRatio(stop.color, WHITE_HEX);
      const obsidianRatio = wcagContrastRatio(stop.color, OBSIDIAN_HEX);
      return {
        stopId: stop.id,
        color: stop.color,
        position: stop.position,
        onWhite: {
          ratio: whiteRatio,
          rating: classifyWcagRatio(whiteRatio),
        },
        onObsidian: {
          ratio: obsidianRatio,
          rating: classifyWcagRatio(obsidianRatio),
        },
      };
    });

    const worstWhite = perStop.reduce((min, cur) =>
      cur.onWhite.ratio < min.onWhite.ratio ? cur : min,
    );
    const worstObsidian = perStop.reduce((min, cur) =>
      cur.onObsidian.ratio < min.onObsidian.ratio ? cur : min,
    );

    const recommended: "white" | "obsidian" =
      worstWhite.onWhite.ratio >= worstObsidian.onObsidian.ratio
        ? "white"
        : "obsidian";

    const bestWorst =
      recommended === "white" ? worstWhite : worstObsidian;
    const bestWorstRatio =
      recommended === "white"
        ? worstWhite.onWhite.ratio
        : worstObsidian.onObsidian.ratio;

    return {
      perStop,
      worstWhite,
      worstObsidian,
      recommended,
      bestWorst,
      bestWorstRatio,
      hasAnyFailure: bestWorstRatio < 4.5,
    };
  }, [sortedStops]);

  const updateStop = useCallback(
    (stopId: string, patch: Partial<Pick<GradientStop, "color" | "position">>) => {
      if (disabled) return;
      setGradient((prev) => ({
        ...prev,
        stops: prev.stops.map((s) => (s.id === stopId ? { ...s, ...patch } : s)),
      }));
    },
    [disabled, setGradient],
  );

  const handleAddStop = useCallback(
    (atPosition?: number) => {
      if (disabled || gradient.stops.length >= 6) return;
      stopCounterRef.current += 1;
      const sorted = [...gradient.stops].sort((a, b) => a.position - b.position);

      let pos = atPosition;
      let color = "#6366f1";

      if (pos === undefined) {
        // Insert at midpoint of largest gap
        let bestGap = -1;
        let leftStop = sorted[0];
        let rightStop = sorted[sorted.length - 1];
        for (let i = 0; i < sorted.length - 1; i++) {
          const gap = sorted[i + 1].position - sorted[i].position;
          if (gap > bestGap) {
            bestGap = gap;
            leftStop = sorted[i];
            rightStop = sorted[i + 1];
          }
        }
        pos = Math.round((leftStop.position + rightStop.position) / 2);
        color = interpolateHex(leftStop.color, rightStop.color, 0.5);
      } else {
        pos = Math.round(clamp(pos, 0, 100));
        let left = sorted[0];
        let right = sorted[sorted.length - 1];
        for (let i = 0; i < sorted.length - 1; i++) {
          if (pos >= sorted[i].position && pos <= sorted[i + 1].position) {
            left = sorted[i];
            right = sorted[i + 1];
            break;
          }
        }
        const span = Math.max(1, right.position - left.position);
        const t = clamp((pos - left.position) / span, 0, 1);
        color = interpolateHex(left.color, right.color, t);
      }

      const nextStop: GradientStop = {
        id: `stop-${stopCounterRef.current}`,
        color,
        position: pos,
      };
      setGradient((prev) => ({
        ...prev,
        stops: [...prev.stops, nextStop],
      }));
      setSelectedStopId(nextStop.id);
      setHexDraft(null);
    },
    [disabled, gradient.stops, setGradient],
  );

  const handleRemoveStop = useCallback(
    (stopId: string) => {
      if (disabled || gradient.stops.length <= 2) return;
      const remaining = gradient.stops.filter((s) => s.id !== stopId);
      setGradient((prev) => ({
        ...prev,
        stops: prev.stops.filter((s) => s.id !== stopId),
      }));
      if (selectedStopId === stopId && remaining[0]) {
        setSelectedStopId(remaining[0].id);
        setHexDraft(null);
      }
    },
    [disabled, gradient.stops, selectedStopId, setGradient],
  );

  const positionFromRailPointer = useCallback((clientX: number) => {
    const rail = railRef.current;
    if (!rail) return 50;
    const rect = rail.getBoundingClientRect();
    return Math.round(
      clamp(((clientX - rect.left) / Math.max(1, rect.width)) * 100, 0, 100),
    );
  }, []);

  const handleThumbPointerDown = useCallback(
    (e: PointerEvent<HTMLButtonElement>, stopId: string) => {
      if (disabled) return;
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      draggingStopIdRef.current = stopId;
      setSelectedStopId(stopId);
      setHexDraft(null);
    },
    [disabled],
  );

  const handleThumbPointerMove = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      const stopId = draggingStopIdRef.current;
      if (!stopId) return;
      const nextPos = positionFromRailPointer(e.clientX);
      updateStop(stopId, { position: nextPos });
    },
    [positionFromRailPointer, updateStop],
  );

  const handleThumbPointerUp = useCallback(
    (e: PointerEvent<HTMLButtonElement>) => {
      if (draggingStopIdRef.current) {
        draggingStopIdRef.current = null;
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      }
    },
    [],
  );

  const handleThumbKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, stop: GradientStop) => {
      if (disabled) return;
      const step = e.shiftKey ? 10 : 2;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        updateStop(stop.id, { position: clamp(stop.position - step, 0, 100) });
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        updateStop(stop.id, { position: clamp(stop.position + step, 0, 100) });
      } else if (
        (e.key === "Delete" || e.key === "Backspace") &&
        gradient.stops.length > 2
      ) {
        e.preventDefault();
        handleRemoveStop(stop.id);
      }
    },
    [disabled, gradient.stops.length, handleRemoveStop, updateStop],
  );

  const updateAngleFromDial = useCallback(
    (clientX: number, clientY: number) => {
      const dial = dialRef.current;
      if (!dial) return;
      const rect = dial.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      // 0deg points up (12 o'clock), clockwise positive
      const rad = Math.atan2(clientX - cx, -(clientY - cy));
      const deg = Math.round(((rad * 180) / Math.PI + 360) % 360);
      setGradient((prev) => ({ ...prev, angle: deg }));
    },
    [setGradient],
  );

  const handleCopy = useCallback(() => {
    const cssLine = `background: ${gradientCss};`;
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(cssLine).catch(() => {});
    }
    onCopyCss?.(cssLine);
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
  }, [gradientCss, onCopyCss]);

  if (state !== "ready") {
    return (
      <ProShell className={className}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Computing WCAG contrast ramps"
              : state === "empty"
                ? "No gradient stops defined"
                : "Contrast evaluator failed"
          }
          detail={
            state === "empty"
              ? "Add at least two color stops to generate a gradient."
              : state === "error"
                ? "Unable to parse gradient color palette."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  return (
    <ProShell
      className={`@container flex flex-col ${disabled ? "pointer-events-none opacity-60" : ""} ${className}`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
            <Palette size={13} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
              {title}
            </p>
            <p className="truncate font-mono text-[10px] text-[var(--muted)]">
              WCAG 2.1 luminance · {gradient.stops.length} stops
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[var(--accent)] px-2.5 py-1 text-[10.5px] font-semibold text-[var(--accent-fg)] transition hover:opacity-90"
        >
          {copied ? <Check size={11} /> : <Copy size={11} />}
          <span>{copied ? "Copied CSS" : "Copy CSS"}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-3 p-3 @lg:grid-cols-12">
        {/* Left Column: Live Preview, Rail & Controls */}
        <div className="space-y-3 @lg:col-span-7">
          {/* Live Gradient Stage with Dual Polarity Contrast Overlays */}
          <div
            className="relative flex min-h-[124px] flex-col justify-between overflow-hidden rounded-xl border border-[var(--border-hi)] p-3"
            style={{ background: gradientCss }}
          >
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="rounded-md bg-black/45 px-2 py-0.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-white backdrop-blur-xs">
                {gradient.type}
                {gradient.type !== "radial" ? ` · ${gradient.angle}°` : ""}
              </span>
              <div className="flex items-center gap-1">
                {GRADIENT_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      setGradient(preset.value);
                      setSelectedStopId(preset.value.stops[0].id);
                      setHexDraft(null);
                    }}
                    className="rounded-md bg-black/45 px-1.5 py-0.5 text-[9.5px] font-medium text-white/90 backdrop-blur-xs transition hover:bg-black/65"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Dual Polarity Live Typography Samples */}
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-lg border border-white/25 bg-black/15 px-2.5 py-1.5 backdrop-blur-[2px]">
                <p
                  className="truncate text-[12px] font-semibold"
                  style={{ color: WHITE_HEX }}
                >
                  White Aa
                </p>
                <p
                  className="font-mono text-[10px] tabular-nums"
                  style={{ color: WHITE_HEX }}
                >
                  min {contrastAudit.worstWhite.onWhite.ratio.toFixed(1)}:1{" "}
                  {contrastAudit.worstWhite.onWhite.rating}
                </p>
              </div>
              <div className="rounded-lg border border-black/25 bg-white/15 px-2.5 py-1.5 backdrop-blur-[2px]">
                <p
                  className="truncate text-[12px] font-semibold"
                  style={{ color: OBSIDIAN_HEX }}
                >
                  Obsidian Aa
                </p>
                <p
                  className="font-mono text-[10px] tabular-nums"
                  style={{ color: OBSIDIAN_HEX }}
                >
                  min {contrastAudit.worstObsidian.onObsidian.ratio.toFixed(1)}
                  :1 {contrastAudit.worstObsidian.onObsidian.rating}
                </p>
              </div>
            </div>
          </div>

          {/* Interactive Draggable Multi-Stop Gradient Rail */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="font-medium text-[var(--fg-2)]">
                Color Stops{" "}
                <span className="text-[var(--muted)]">(drag or click rail)</span>
              </span>
              <button
                type="button"
                disabled={gradient.stops.length >= 6}
                onClick={() => handleAddStop()}
                className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-semibold text-[var(--fg)] transition hover:border-[var(--border-hi)] disabled:opacity-40"
              >
                <Plus size={10} />
                Stop
              </button>
            </div>

            <div className="px-2 py-2">
              <div
                ref={railRef}
                onClick={(e) => {
                  if (disabled) return;
                  handleAddStop(positionFromRailPointer(e.clientX));
                }}
                className="relative h-5 w-full cursor-crosshair rounded-full border border-[var(--border-hi)]"
                style={{ background: railCss }}
              >
                {gradient.stops.map((stop) => {
                  const isSelected = stop.id === activeStop?.id;
                  return (
                    <button
                      key={stop.id}
                      type="button"
                      role="slider"
                      aria-label={`Gradient stop ${stop.color} at ${stop.position}%`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={stop.position}
                      onPointerDown={(e) => handleThumbPointerDown(e, stop.id)}
                      onPointerMove={handleThumbPointerMove}
                      onPointerUp={handleThumbPointerUp}
                      onPointerCancel={handleThumbPointerUp}
                      onKeyDown={(e) => handleThumbKeyDown(e, stop)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedStopId(stop.id);
                        setHexDraft(null);
                      }}
                      style={{
                        left: `${stop.position}%`,
                        background: stop.color,
                        touchAction: "none",
                      }}
                      className={`absolute top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2 cursor-grab rounded-full border-2 shadow-md transition-transform active:cursor-grabbing ${
                        isSelected
                          ? "z-20 scale-115 border-white ring-2 ring-[var(--accent)]"
                          : "z-10 border-white/85 hover:scale-105"
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>

          {/* Type Switcher + Angle Dial & Slider */}
          <div className="flex flex-wrap items-center gap-2">
            <div
              role="radiogroup"
              aria-label="Gradient geometry type"
              className="flex shrink-0 items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-0.5"
            >
              {(["linear", "radial", "conic"] as const).map((gType) => {
                const active = gradient.type === gType;
                return (
                  <button
                    key={gType}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() =>
                      setGradient((prev) => ({ ...prev, type: gType }))
                    }
                    className={`relative rounded-md px-2.5 py-1 text-[10.5px] font-semibold capitalize transition ${
                      active
                        ? "text-[var(--accent-fg)]"
                        : "text-[var(--muted)] hover:text-[var(--fg)]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={`${uid}-grad-type`}
                        transition={snappy}
                        className="absolute inset-0 rounded-md bg-[var(--accent)]"
                      />
                    )}
                    <span className="relative z-10">{gType}</span>
                  </button>
                );
              })}
            </div>

            {/* Interactive Angle Dial + Range Slider */}
            <div
              className={`flex min-w-[165px] flex-1 items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 ${
                gradient.type === "radial" ? "opacity-45" : ""
              }`}
            >
              <div
                ref={dialRef}
                role="slider"
                tabIndex={gradient.type === "radial" ? -1 : 0}
                aria-label="Gradient angle dial"
                aria-valuemin={0}
                aria-valuemax={360}
                aria-valuenow={gradient.angle}
                onPointerDown={(e) => {
                  if (disabled || gradient.type === "radial") return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  draggingDialRef.current = true;
                  updateAngleFromDial(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (!draggingDialRef.current) return;
                  updateAngleFromDial(e.clientX, e.clientY);
                }}
                onPointerUp={(e) => {
                  if (draggingDialRef.current) {
                    draggingDialRef.current = false;
                    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                      e.currentTarget.releasePointerCapture(e.pointerId);
                    }
                  }
                }}
                onKeyDown={(e) => {
                  if (gradient.type === "radial") return;
                  if (e.key === "ArrowRight" || e.key === "ArrowUp") {
                    e.preventDefault();
                    setGradient((p) => ({ ...p, angle: (p.angle + 15) % 360 }));
                  } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
                    e.preventDefault();
                    setGradient((p) => ({
                      ...p,
                      angle: (p.angle + 345) % 360,
                    }));
                  }
                }}
                style={{ touchAction: "none" }}
                className="relative flex h-6 w-6 shrink-0 cursor-grab items-center justify-center rounded-full border border-[var(--border-hi)] bg-[var(--surface)] active:cursor-grabbing"
              >
                <span
                  className="h-2.5 w-0.5 origin-bottom rounded-full bg-[var(--accent)]"
                  style={{
                    transform: `translateY(-4px) rotate(${gradient.angle}deg)`,
                  }}
                />
              </div>

              <input
                type="range"
                min={0}
                max={360}
                step={1}
                disabled={disabled || gradient.type === "radial"}
                value={gradient.angle}
                onChange={(e) =>
                  setGradient((prev) => ({
                    ...prev,
                    angle: Number(e.target.value),
                  }))
                }
                aria-label="Gradient angle in degrees"
                className="nudge-range h-1.5 min-w-0 flex-1"
              />
              <span className="w-8 shrink-0 text-right font-mono text-[10.5px] tabular-nums text-[var(--fg-2)]">
                {gradient.angle}°
              </span>
            </div>
          </div>

          {/* Active Stop Swatch & Hex Editor */}
          {activeStop && (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/70 p-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label className="relative flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-[var(--border-hi)]">
                    <span
                      className="h-full w-full"
                      style={{ background: activeStop.color }}
                    />
                    <input
                      type="color"
                      value={activeStop.color}
                      onChange={(e) => {
                        updateStop(activeStop.id, { color: e.target.value });
                        setHexDraft(null);
                      }}
                      aria-label="Pick stop color"
                      className="absolute inset-0 cursor-pointer opacity-0"
                    />
                  </label>
                  <input
                    type="text"
                    value={hexDraft ?? activeStop.color}
                    onChange={(e) => {
                      const raw = e.target.value;
                      setHexDraft(raw);
                      const parsed = normalizeHex(raw);
                      if (parsed) {
                        updateStop(activeStop.id, { color: parsed });
                      }
                    }}
                    onBlur={() => setHexDraft(null)}
                    aria-label="Stop hex color value"
                    className="w-[82px] rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 font-mono text-[11px] uppercase text-[var(--fg)] focus:border-[var(--accent)] focus:outline-none"
                  />
                  <span className="font-mono text-[10.5px] tabular-nums text-[var(--muted)]">
                    @{activeStop.position}%
                  </span>
                </div>

                <div className="flex items-center gap-1">
                  {QUICK_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => {
                        updateStop(activeStop.id, { color: swatch });
                        setHexDraft(null);
                      }}
                      aria-label={`Set stop color to ${swatch}`}
                      style={{ background: swatch }}
                      className={`h-4 w-4 rounded-full border transition hover:scale-110 ${
                        activeStop.color.toLowerCase() === swatch
                          ? "border-white ring-1 ring-[var(--accent)]"
                          : "border-white/30"
                      }`}
                    />
                  ))}
                  <button
                    type="button"
                    disabled={gradient.stops.length <= 2}
                    onClick={() => handleRemoveStop(activeStop.id)}
                    aria-label="Remove selected color stop"
                    className="ml-1 flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] transition hover:text-[var(--fg)] disabled:opacity-35"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: WCAG 2.1 Per-Stop Contrast Matrix & Warning */}
        <div className="flex flex-col justify-between gap-2.5 @lg:col-span-5">
          <div className="space-y-2">
            {/* Worst-Stop Diagnostic Alert */}
            {contrastAudit.hasAnyFailure ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedStopId(contrastAudit.bestWorst.stopId);
                  setHexDraft(null);
                }}
                role="alert"
                className="flex w-full items-start gap-2 rounded-xl border px-2.5 py-2 text-left transition hover:opacity-95"
                style={{
                  borderColor: "color-mix(in srgb, #f59e0b 45%, transparent)",
                  background: "color-mix(in srgb, #f59e0b 12%, transparent)",
                  color: "color-mix(in srgb, #f59e0b 84%, var(--fg))",
                }}
              >
                <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                <div className="min-w-0 text-[10.5px] leading-snug">
                  <p className="font-semibold">
                    Worst-stop warning ({contrastAudit.bestWorst.position}%)
                  </p>
                  <p className="font-mono text-[10px] opacity-90">
                    {contrastAudit.bestWorst.color.toUpperCase()} reaches{" "}
                    {contrastAudit.bestWorstRatio.toFixed(1)}:1 on best polarity
                    ({contrastAudit.recommended === "white" ? "#fff" : "#09090b"}
                    ) — click to inspect.
                  </p>
                </div>
              </button>
            ) : (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border px-2.5 py-2 text-[10.5px] leading-snug"
                style={{
                  borderColor: "color-mix(in srgb, #10b981 42%, transparent)",
                  background: "color-mix(in srgb, #10b981 12%, transparent)",
                  color: "color-mix(in srgb, #10b981 82%, var(--fg))",
                }}
              >
                <CheckCircle2 size={14} className="mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <p className="font-semibold">
                    All stops pass WCAG{" "}
                    {contrastAudit.bestWorstRatio >= 7 ? "AAA" : "AA"}
                  </p>
                  <p className="font-mono text-[10px] opacity-90">
                    Safe foreground:{" "}
                    {contrastAudit.recommended === "white"
                      ? "White #ffffff"
                      : "Obsidian #09090b"}{" "}
                    (min {contrastAudit.bestWorstRatio.toFixed(1)}:1)
                  </p>
                </div>
              </div>
            )}

            {/* Per-Stop Contrast Table */}
            <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60">
              <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 border-b border-[var(--border)] px-2.5 py-1.5 font-mono text-[9.5px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                <span>Stop</span>
                <span className="text-right">vs #fff</span>
                <span className="text-right">vs #09090b</span>
              </div>

              <div className="divide-y divide-[var(--border)]">
                {contrastAudit.perStop.map((row) => {
                  const isSelected = row.stopId === activeStop?.id;
                  return (
                    <button
                      key={row.stopId}
                      type="button"
                      onClick={() => {
                        setSelectedStopId(row.stopId);
                        setHexDraft(null);
                      }}
                      className={`grid w-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 px-2.5 py-1.5 text-left transition ${
                        isSelected
                          ? "bg-[var(--surface-3)]"
                          : "hover:bg-[var(--surface-3)]/50"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/30"
                          style={{ background: row.color }}
                        />
                        <span className="truncate font-mono text-[10.5px] uppercase text-[var(--fg)]">
                          {row.color}
                        </span>
                        <span className="shrink-0 font-mono text-[9.5px] text-[var(--muted)]">
                          {row.position}%
                        </span>
                      </div>

                      <span
                        className="rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold tabular-nums"
                        style={badgeTone(row.onWhite.rating)}
                      >
                        {row.onWhite.ratio.toFixed(1)}:1 {row.onWhite.rating}
                      </span>

                      <span
                        className="rounded border px-1.5 py-0.5 font-mono text-[9.5px] font-semibold tabular-nums"
                        style={badgeTone(row.onObsidian.rating)}
                      >
                        {row.onObsidian.ratio.toFixed(1)}:1{" "}
                        {row.onObsidian.rating}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Generated CSS Readout */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-2">
            <p className="mb-1 font-mono text-[9.5px] uppercase tracking-wider text-[var(--muted)]">
              CSS Output
            </p>
            <code className="block break-all font-mono text-[10px] leading-relaxed text-[var(--fg-2)]">
              background: {gradientCss};
            </code>
          </div>
        </div>
      </div>
    </ProShell>
  );
}

export default ProGradientContrastStudio;
