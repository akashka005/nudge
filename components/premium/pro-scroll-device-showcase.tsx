"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  AnimatePresence,
  motion,
  useMotionTemplate,
  useMotionValue,
  useSpring,
  useTransform,
} from "motion/react";
import {
  Activity,
  CheckCircle2,
  Cpu,
  Globe,
  Monitor,
  Rocket,
  RotateCcw,
  Sliders,
  Sparkles,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type DeviceScreenId = "studio" | "telemetry" | "deploy";

export interface DeviceScreenSpec {
  id: DeviceScreenId;
  index: string;
  label: string;
  headline: string;
  caption: string;
  checkpoint: number; // 0..100
}

export interface ProScrollDeviceShowcaseProps {
  title?: string;
  screens?: DeviceScreenSpec[];
  /** Controlled scrub progress 0..100 */
  progress?: number;
  defaultProgress?: number;
  onProgressChange?: (progress: number) => void;
  onActiveScreenChange?: (screenId: DeviceScreenId) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

export const DEFAULT_DEVICE_SCREENS: DeviceScreenSpec[] = [
  {
    id: "studio",
    index: "01",
    label: "Studio",
    headline: "Interactive Motion Canvas",
    caption: "Tune spring stiffness and inspect component frames live.",
    checkpoint: 0,
  },
  {
    id: "telemetry",
    index: "02",
    label: "Telemetry",
    headline: "Global Edge Observability",
    caption: "Monitor real-time P99 latency across active edge POPs.",
    checkpoint: 50,
  },
  {
    id: "deploy",
    index: "03",
    label: "Deploy",
    headline: "Atomic Canary Promotion",
    caption: "Ship verified builds globally with one-click rollback.",
    checkpoint: 100,
  },
];

const CURVE_PRESETS = [
  { id: "spring", label: "Spring", stiffness: 420, damping: 32, path: "M 4 36 C 18 6, 36 8, 56 14 C 72 18, 86 12, 116 14" },
  { id: "fluid", label: "Fluid", stiffness: 260, damping: 26, path: "M 4 36 C 24 34, 38 14, 66 12 C 86 11, 102 14, 116 14" },
  { id: "snappy", label: "Snappy", stiffness: 540, damping: 34, path: "M 4 36 C 12 4, 24 12, 42 15 C 62 15, 92 14, 116 14" },
] as const;

const EDGE_REGIONS = [
  { id: "sfo", code: "SFO", latency: "11ms", load: 74, requests: "4.8k/s" },
  { id: "lhr", code: "LHR", latency: "16ms", load: 62, requests: "3.9k/s" },
  { id: "nrt", code: "NRT", latency: "19ms", load: 51, requests: "2.6k/s" },
] as const;

function screenIdFromProgress(
  pct: number,
  screens: DeviceScreenSpec[],
): DeviceScreenId {
  if (screens.length === 0) return "studio";
  if (pct < 34) return screens[0].id;
  if (pct < 68) return (screens[1] ?? screens[0]).id;
  return (screens[2] ?? screens[screens.length - 1]).id;
}

function StudioScreen({
  disabled,
  reduced,
}: {
  disabled: boolean;
  reduced: boolean;
}) {
  const [curveIdx, setCurveIdx] = useState(0);
  const [wireframe, setWireframe] = useState(false);
  const activeCurve = CURVE_PRESETS[curveIdx];

  return (
    <div className="flex h-full flex-col justify-between gap-2.5 p-2.5 @[520px]:p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-semibold text-[var(--fg-2)]">
          <Sliders size={10} className="text-[var(--accent)]" aria-hidden="true" />
          01 STUDIO · PHYSICS
        </span>
        <button
          type="button"
          disabled={disabled}
          aria-pressed={wireframe}
          onClick={() => setWireframe((w) => !w)}
          className={`rounded-full border px-2 py-0.5 font-mono text-[8.5px] font-semibold transition ${
            wireframe
              ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--fg)]"
              : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--muted)] hover:text-[var(--fg)]"
          } disabled:cursor-not-allowed`}
        >
          {wireframe ? "Grid ON" : "Grid OFF"}
        </button>
      </div>

      {/* Curve Visualization Card */}
      <div
        className={`relative flex flex-1 flex-col justify-between rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/80 p-2.5 ${
          wireframe ? "dot-grid-bg" : ""
        }`}
      >
        <div className="flex items-center justify-between text-[10px]">
          <span className="font-semibold text-[var(--fg)]">
            {activeCurve.label} Profile
          </span>
          <span className="font-mono text-[9px] tabular-nums text-[var(--muted)]">
            k={activeCurve.stiffness} · c={activeCurve.damping}
          </span>
        </div>

        <svg
          viewBox="0 0 120 42"
          className="my-1 h-10 w-full overflow-visible"
          aria-hidden="true"
        >
          <line
            x1={4}
            y1={14}
            x2={116}
            y2={14}
            stroke="var(--border-hi)"
            strokeDasharray="3 3"
            strokeWidth={1}
          />
          <motion.path
            key={activeCurve.id}
            d={activeCurve.path}
            fill="none"
            stroke="var(--accent)"
            strokeWidth={2.2}
            strokeLinecap="round"
            initial={reduced ? false : { pathLength: 0.15 }}
            animate={{ pathLength: 1 }}
            transition={
              reduced ? { duration: 0.01 } : { duration: 0.45, ease: "easeOut" }
            }
          />
        </svg>

        <div className="grid grid-cols-3 gap-1">
          {CURVE_PRESETS.map((preset, idx) => (
            <button
              key={preset.id}
              type="button"
              disabled={disabled}
              aria-pressed={idx === curveIdx}
              onClick={() => setCurveIdx(idx)}
              className={`rounded-md border px-1.5 py-1 font-mono text-[9px] font-semibold transition ${
                idx === curveIdx
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-2)] hover:border-[var(--border-hi)]"
              } disabled:cursor-not-allowed`}
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function TelemetryScreen({ disabled }: { disabled: boolean }) {
  const { spring } = useProMotion();
  const [regionIdx, setRegionIdx] = useState(0);
  const region = EDGE_REGIONS[regionIdx];

  return (
    <div className="flex h-full flex-col justify-between gap-2.5 p-2.5 @[520px]:p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-semibold text-[var(--fg-2)]">
          <Activity size={10} className="text-[var(--accent)]" aria-hidden="true" />
          02 TELEMETRY · EDGE
        </span>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[8.5px] font-semibold text-[var(--fg)]">
          <Globe size={9} className="text-emerald-500" aria-hidden="true" />
          99.99% SLA
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.5">
        {EDGE_REGIONS.map((reg, idx) => {
          const active = idx === regionIdx;
          return (
            <button
              key={reg.id}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => setRegionIdx(idx)}
              className={`flex flex-col items-start rounded-lg border p-2 text-left transition ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                  : "border-[var(--border)] bg-[var(--surface-2)]/80 hover:border-[var(--border-hi)]"
              } disabled:cursor-not-allowed`}
            >
              <span className="font-mono text-[9px] font-bold text-[var(--muted)]">
                {reg.code}
              </span>
              <span className="mt-0.5 font-mono text-[12px] font-semibold tabular-nums text-[var(--fg)]">
                {reg.latency}
              </span>
            </button>
          );
        })}
      </div>

      {/* Live Load Meter */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/75 p-2.5">
        <div className="mb-1.5 flex items-center justify-between font-mono text-[9.5px]">
          <span className="text-[var(--fg-2)]">
            {region.code} Throughput:{" "}
            <strong className="text-[var(--fg)]">{region.requests}</strong>
          </span>
          <span className="tabular-nums text-[var(--muted)]">
            {region.load}% capacity
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
          <motion.div
            animate={{ width: `${region.load}%` }}
            transition={spring}
            className="h-full rounded-full bg-[var(--accent)]"
          />
        </div>
      </div>
    </div>
  );
}

function DeployScreen({ disabled }: { disabled: boolean }) {
  const { spring } = useProMotion();
  const [promoted, setPromoted] = useState(false);

  return (
    <div className="flex h-full flex-col justify-between gap-2.5 p-2.5 @[520px]:p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-semibold text-[var(--fg-2)]">
          <Rocket size={10} className="text-[var(--accent)]" aria-hidden="true" />
          03 DEPLOY · RELEASE
        </span>
        <span className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 font-mono text-[8.5px] font-semibold text-[var(--fg-2)]">
          sha 8f4c2a
        </span>
      </div>

      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/80 p-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[11px] font-semibold text-[var(--fg)]">
              {promoted ? "Production Global 100%" : "Canary Ring · 25%"}
            </p>
            <p className="font-mono text-[9px] text-[var(--muted)]">
              {promoted ? "All 34 POPs synchronized" : "8 POPs healthy · 0 errors"}
            </p>
          </div>
          <CheckCircle2
            size={16}
            aria-hidden="true"
            className={promoted ? "text-emerald-500" : "text-[var(--accent)]"}
          />
        </div>

        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
          <motion.div
            animate={{ width: promoted ? "100%" : "25%" }}
            transition={spring}
            className={`h-full rounded-full ${
              promoted ? "bg-emerald-500" : "bg-[var(--accent)]"
            }`}
          />
        </div>
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={disabled}
          onClick={() => setPromoted((p) => !p)}
          className={`flex-1 rounded-lg px-2.5 py-1.5 text-[10.5px] font-semibold transition ${
            promoted
              ? "border border-[var(--border-hi)] bg-[var(--surface-2)] text-[var(--fg)] hover:bg-[var(--surface-3)]"
              : "bg-[var(--accent)] text-[var(--accent-fg)] hover:brightness-110"
          } disabled:cursor-not-allowed`}
        >
          {promoted ? "Rollback to Canary" : "Promote to 100%"}
        </button>
      </div>
    </div>
  );
}

export function ProScrollDeviceShowcase({
  title = "Scroll-Driven 3D Workstation",
  screens = DEFAULT_DEVICE_SCREENS,
  progress,
  defaultProgress = 12,
  onProgressChange,
  onActiveScreenChange,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProScrollDeviceShowcaseProps) {
  const uid = useId();
  const { spring, fluid, reduced } = useProMotion();

  const safeScreens = useMemo(
    () => (screens.length > 0 ? screens : DEFAULT_DEVICE_SCREENS),
    [screens],
  );

  const [pct, setPct] = useControllable<number>(
    progress,
    Math.max(0, Math.min(100, defaultProgress)),
    onProgressChange,
  );

  const clampedPct = Math.max(0, Math.min(100, Math.round(pct)));
  const activeScreenId = useMemo(
    () => screenIdFromProgress(clampedPct, safeScreens),
    [clampedPct, safeScreens],
  );
  const activeScreen = useMemo(
    () => safeScreens.find((s) => s.id === activeScreenId) ?? safeScreens[0],
    [activeScreenId, safeScreens],
  );

  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const lastNotifiedScreenRef = useRef<DeviceScreenId>(activeScreenId);
  const programmaticScrollRef = useRef<boolean>(false);
  const unlockTimerRef = useRef<number | null>(null);

  // Smooth spring-driven 3D transform values derived from scrub/scroll progress (0..1)
  const rawProgressMV = useMotionValue(clampedPct / 100);
  const smoothProgressMV = useSpring(rawProgressMV, {
    stiffness: reduced ? 1000 : 210,
    damping: reduced ? 100 : 28,
    mass: 0.75,
  });

  const rotateXMV = useTransform(smoothProgressMV, [0, 1], reduced ? [0, 0] : [28, 0]);
  const rotateYMV = useTransform(smoothProgressMV, [0, 1], reduced ? [0, 0] : [-18, 0]);
  const rotateZMV = useTransform(smoothProgressMV, [0, 1], reduced ? [0, 0] : [2.5, 0]);
  const scaleMV = useTransform(smoothProgressMV, [0, 1], reduced ? [1, 1] : [0.92, 1]);
  const glareOpacityMV = useTransform(smoothProgressMV, [0, 1], [0.34, 0.08]);

  const deviceTransform = useMotionTemplate`perspective(1050px) rotateX(${rotateXMV}deg) rotateY(${rotateYMV}deg) rotateZ(${rotateZMV}deg) scale(${scaleMV})`;

  useEffect(() => {
    rawProgressMV.set(clampedPct / 100);
  }, [clampedPct, rawProgressMV]);

  useEffect(() => {
    if (lastNotifiedScreenRef.current !== activeScreenId) {
      lastNotifiedScreenRef.current = activeScreenId;
      onActiveScreenChange?.(activeScreenId);
    }
  }, [activeScreenId, onActiveScreenChange]);

  useEffect(() => {
    return () => {
      if (unlockTimerRef.current !== null) {
        window.clearTimeout(unlockTimerRef.current);
      }
    };
  }, []);

  const syncScrollToPercent = useCallback(
    (targetPct: number, instant = false) => {
      const clamped = Math.max(0, Math.min(100, Math.round(targetPct)));
      setPct(clamped);

      const vp = scrollViewportRef.current;
      if (!vp) return;
      const maxScroll = Math.max(1, vp.scrollHeight - vp.clientHeight);
      const targetTop = (clamped / 100) * maxScroll;

      programmaticScrollRef.current = true;
      vp.scrollTo({
        top: targetTop,
        behavior: instant || reduced ? "auto" : "smooth",
      });

      if (unlockTimerRef.current !== null) {
        window.clearTimeout(unlockTimerRef.current);
      }
      unlockTimerRef.current = window.setTimeout(
        () => {
          programmaticScrollRef.current = false;
        },
        instant || reduced ? 40 : 320,
      );
    },
    [reduced, setPct],
  );

  // Align initial scroll position with defaultProgress on mount
  useEffect(() => {
    const vp = scrollViewportRef.current;
    if (!vp) return;
    const maxScroll = Math.max(1, vp.scrollHeight - vp.clientHeight);
    vp.scrollTop = (clampedPct / 100) * maxScroll;
    // Only align once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleViewportScroll = useCallback(() => {
    if (programmaticScrollRef.current) return;
    const vp = scrollViewportRef.current;
    if (!vp) return;
    const maxScroll = Math.max(1, vp.scrollHeight - vp.clientHeight);
    const nextPct = Math.round(
      Math.max(0, Math.min(100, (vp.scrollTop / maxScroll) * 100)),
    );
    if (nextPct !== clampedPct) {
      setPct(nextPct);
    }
  }, [clampedPct, setPct]);

  const handleTabKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (disabled) return;
      const idx = safeScreens.findIndex((s) => s.id === activeScreenId);
      if (e.key === "ArrowRight") {
        e.preventDefault();
        const next = safeScreens[(idx + 1) % safeScreens.length];
        syncScrollToPercent(next.checkpoint);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        const prev =
          safeScreens[(idx - 1 + safeScreens.length) % safeScreens.length];
        syncScrollToPercent(prev.checkpoint);
      }
    },
    [activeScreenId, disabled, safeScreens, syncScrollToPercent],
  );

  if (state !== "ready") {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Preparing 3D workstation display…"
              : state === "error"
                ? "Device showcase unavailable"
                : "No device screens configured"
          }
          detail={
            state === "error"
              ? "Failed to initialize scroll-linked perspective rig."
              : state === "empty"
                ? "Supply at least one display screen to preview."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  // Deterministic live telemetry readout matching the target tilt
  const readoutRotX = reduced ? 0 : (28 * (1 - clampedPct / 100)).toFixed(1);
  const readoutRotY = reduced ? 0 : (-18 * (1 - clampedPct / 100)).toFixed(1);
  const readoutScale = reduced ? "1.00" : (0.92 + 0.08 * (clampedPct / 100)).toFixed(2);

  return (
    <ProShell
      className={`@container flex h-full min-h-[380px] max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      {/* Top Header with 3 Screen Checkpoints */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/80 px-3 py-2 @[580px]:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--accent-soft)] text-[var(--accent)]">
            <Monitor size={11} aria-hidden="true" />
          </span>
          <h3 className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)] @[580px]:text-[13px]">
            {title}
          </h3>
        </div>

        <div className="flex items-center gap-1.5">
          <div
            role="tablist"
            aria-label="Workstation screens"
            onKeyDown={handleTabKeyDown}
            className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5"
          >
            {safeScreens.map((scr) => {
              const selected = scr.id === activeScreenId;
              return (
                <button
                  key={scr.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  disabled={disabled}
                  onClick={() => syncScrollToPercent(scr.checkpoint)}
                  className={`relative rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors @[540px]:px-2.5 ${
                    selected
                      ? "text-[var(--fg)]"
                      : "text-[var(--muted)] hover:text-[var(--fg-2)]"
                  } disabled:cursor-not-allowed`}
                >
                  {selected && (
                    <motion.span
                      layoutId={`${uid}-screen-pill`}
                      transition={spring}
                      className="absolute inset-0 rounded-full border border-[var(--border-hi)] bg-[var(--surface-3)]"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1">
                    <span className="font-mono text-[9px] opacity-75">
                      {scr.index}
                    </span>
                    <span className="hidden @[420px]:inline">{scr.label}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={disabled}
            aria-label="Reset scroll angle to isometric start"
            onClick={() => syncScrollToPercent(0)}
            className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed"
          >
            <RotateCcw size={10.5} aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Self-Contained Scrollable Viewport Driving Sticky 3D Device Stage */}
      <div
        ref={scrollViewportRef}
        onScroll={handleViewportScroll}
        tabIndex={0}
        aria-label="Scrollable 3D workstation showcase viewport"
        className="relative min-h-[245px] flex-1 overflow-y-auto overscroll-contain bg-[var(--canvas)]/65 @[580px]:min-h-[295px]"
        style={{
          maxHeight: "420px",
          backgroundImage:
            "radial-gradient(circle at 50% 20%, var(--accent-soft), transparent 64%)",
        }}
      >
        {/* Scroll Track Height (gives generous tactile scroll travel inside the card) */}
        <div className="relative h-[740px] w-full">
          {/* Pinned Sticky 3D Stage */}
          <div className="sticky top-0 flex h-[248px] w-full flex-col items-center justify-center px-3 py-2.5 @[580px]:h-[304px] @[580px]:px-6">
            {/* Floating Transform Readout Badges (wide viewports) */}
            <div className="pointer-events-none absolute inset-x-3 top-2.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)]/85 px-2 py-0.5 font-mono text-[9px] font-medium text-[var(--fg-2)] backdrop-blur-sm">
                <Cpu size={9.5} className="text-[var(--accent)]" aria-hidden="true" />
                <span>{activeScreen.headline}</span>
              </span>

              <span className="hidden rounded-full border border-[var(--border)] bg-[var(--surface)]/85 px-2 py-0.5 font-mono text-[9px] tabular-nums text-[var(--muted)] backdrop-blur-sm @[520px]:inline-block">
                rx {readoutRotX}° · ry {readoutRotY}° · s {readoutScale}
              </span>
            </div>

            {/* 3D Hardware Display Frame */}
            <motion.div
              style={{
                transform: deviceTransform,
                transformStyle: "preserve-3d",
                willChange: "transform",
              }}
              className="relative mt-4 w-full max-w-[460px] @[860px]:max-w-[540px]"
            >
              {/* Metallic Outer Chassis Bezel */}
              <div className="relative overflow-hidden rounded-[20px] border-2 border-[var(--border-hi)] bg-[var(--surface-3)] p-[6px] shadow-[0_26px_60px_-20px_rgba(0,0,0,0.55)] @[520px]:rounded-[24px] @[520px]:p-[8px]">
                {/* Dynamic Specular Glare Sheen */}
                <motion.div
                  aria-hidden="true"
                  style={{ opacity: glareOpacityMV }}
                  className="pointer-events-none absolute inset-0 z-20 bg-gradient-to-tr from-transparent via-white/30 to-transparent"
                />

                {/* Top Camera Notch Bar */}
                <div className="mb-1.5 flex items-center justify-between px-2">
                  <div className="flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--muted-2)]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--muted-2)]" />
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                  </div>
                  <span className="h-1 w-10 rounded-full bg-[var(--border-hi)]" />
                  <span className="font-mono text-[8px] font-semibold tabular-nums text-[var(--muted)]">
                    {activeScreen.index}/03
                  </span>
                </div>

                {/* Inner OLED Display Glass */}
                <div className="relative h-[160px] overflow-hidden rounded-[13px] border border-[var(--border)] bg-[var(--surface)] @[520px]:h-[198px] @[520px]:rounded-[16px]">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={activeScreen.id}
                      initial={
                        reduced
                          ? { opacity: 1 }
                          : { opacity: 0, y: 8, scale: 0.985 }
                      }
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={
                        reduced
                          ? { opacity: 0 }
                          : { opacity: 0, y: -8, scale: 0.985 }
                      }
                      transition={fluid}
                      className="h-full"
                    >
                      {activeScreen.id === "studio" && (
                        <StudioScreen disabled={disabled} reduced={reduced} />
                      )}
                      {activeScreen.id === "telemetry" && (
                        <TelemetryScreen disabled={disabled} />
                      )}
                      {activeScreen.id === "deploy" && (
                        <DeployScreen disabled={disabled} />
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>

              {/* Precision Aluminum Stand Base */}
              <div
                aria-hidden="true"
                className="mx-auto flex flex-col items-center"
              >
                <div className="h-2.5 w-12 border-x border-[var(--border-hi)] bg-[var(--surface-2)]" />
                <div className="h-1.5 w-28 rounded-full border border-[var(--border-hi)] bg-[var(--surface-3)] shadow-sm" />
              </div>
            </motion.div>
          </div>
        </div>
      </div>

      {/* Bottom Interactive Scrub Bar Dock (0% - 100%) */}
      <footer className="shrink-0 border-t border-[var(--border)] bg-[var(--surface-2)]/85 px-3 py-2.5 @[580px]:px-4">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-[10px]">
          <label
            htmlFor={`${uid}-scrub`}
            className="inline-flex items-center gap-1.5 font-medium text-[var(--fg-2)]"
          >
            <Sparkles size={10} className="text-[var(--accent)]" aria-hidden="true" />
            <span>Scroll viewport or scrub orientation</span>
          </label>
          <span className="font-mono font-semibold tabular-nums text-[var(--fg)]">
            {clampedPct}%
          </span>
        </div>

        <div className="relative flex h-6 items-center">
          <div className="pointer-events-none relative h-1.5 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
            <div
              className="h-full rounded-full bg-[var(--accent)]"
              style={{ width: `${clampedPct}%` }}
            />
          </div>

          {/* Checkpoint Tick Marks */}
          {[0, 50, 100].map((mark) => (
            <span
              key={mark}
              aria-hidden="true"
              className={`pointer-events-none absolute h-2.5 w-[2px] -translate-x-1/2 rounded-full ${
                clampedPct >= mark ? "bg-[var(--accent)]" : "bg-[var(--border-hi)]"
              }`}
              style={{ left: `${mark}%` }}
            />
          ))}

          <input
            id={`${uid}-scrub`}
            type="range"
            min={0}
            max={100}
            step={1}
            disabled={disabled}
            value={clampedPct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={clampedPct}
            aria-valuetext={`${clampedPct}% — ${activeScreen.index} ${activeScreen.label}`}
            onChange={(e) => syncScrollToPercent(Number(e.target.value), true)}
            className="nudge-range absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
          />

          <span
            aria-hidden="true"
            className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 rounded-full border-2 border-[var(--accent)] bg-[var(--surface)] shadow-sm"
            style={{ left: `${clampedPct}%` }}
          />
        </div>

        <div className="mt-1 flex items-center justify-between font-mono text-[9px] text-[var(--muted)]">
          <span>0% · Isometric 28°</span>
          <span className="hidden @[440px]:inline">50% · Telemetry</span>
          <span>100% · Upright 0°</span>
        </div>
      </footer>
    </ProShell>
  );
}

export default ProScrollDeviceShowcase;
