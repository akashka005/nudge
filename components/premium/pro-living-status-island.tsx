"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  Camera,
  Check,
  Mic,
  MicOff,
  PauseCircle,
  PhoneOff,
  Rocket,
  Share2,
  Sparkles,
  X,
  Zap,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useInViewActive,
  useProMotion,
} from "./_shared/motion";

export type IslandMode = "idle" | "deploying" | "voice" | "alert" | "actions";

export interface ProLivingStatusIslandProps {
  mode?: IslandMode;
  defaultMode?: IslandMode;
  onModeChange?: (mode: IslandMode) => void;
  onActionTrigger?: (actionId: string) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

const ISLAND_MODES: Array<{ id: IslandMode; label: string }> = [
  { id: "idle", label: "Idle" },
  { id: "deploying", label: "Deploying" },
  { id: "voice", label: "Voice Call" },
  { id: "alert", label: "Alert" },
  { id: "actions", label: "Quick Actions" },
];

const DEPLOY_LOGS = [
  "Compiling 48 edge routes…",
  "Optimizing motion chunks…",
  "Signing immutable artifact…",
  "Propagating 34 edge PoPs…",
  "v4.18.2 verified & live",
];

const WAVE_BASE_HEIGHTS = [0.32, 0.72, 0.95, 0.56, 0.88, 0.64, 0.36];

function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function ProLivingStatusIsland({
  mode: controlledMode,
  defaultMode = "deploying",
  onModeChange,
  onActionTrigger,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProLivingStatusIslandProps) {
  const uid = useId();
  const shellRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const inView = useInViewActive(shellRef);
  const { reduced, spring, snappy } = useProMotion();

  const [activeMode, setActiveMode] = useControllable<IslandMode>(
    controlledMode,
    defaultMode,
    onModeChange,
  );

  // Deterministic initial state for SSR-safe hydration
  const [deployProgress, setDeployProgress] = useState<number>(64);
  const [callSeconds, setCallSeconds] = useState<number>(134);
  const [muted, setMuted] = useState<boolean>(false);
  const [waveTick, setWaveTick] = useState<number>(0);
  const [alertResolved, setAlertResolved] = useState<boolean>(false);
  const [telemetryLine, setTelemetryLine] = useState<string>(
    "Tap any trigger below to interrupt mid-flight",
  );

  const switchMode = useCallback(
    (nextMode: IslandMode, message?: string) => {
      if (disabled) return;
      if (nextMode === "deploying") {
        setDeployProgress((prev) => (prev >= 100 ? 18 : prev));
      }
      if (nextMode === "alert") {
        setAlertResolved(false);
      }
      if (message) {
        setTelemetryLine(message);
      } else {
        const label =
          ISLAND_MODES.find((m) => m.id === nextMode)?.label ?? nextMode;
        setTelemetryLine(`Morphed to ${label} state`);
      }
      setActiveMode(nextMode);
    },
    [disabled, setActiveMode],
  );

  // Live deployment ring progression (pauses cleanly when scrolled out of view)
  useEffect(() => {
    if (activeMode !== "deploying" || !inView || disabled) return;
    const id = window.setInterval(() => {
      setDeployProgress((prev) => {
        if (prev >= 100) return 14;
        return Math.min(100, prev + 6);
      });
    }, 650);
    return () => window.clearInterval(id);
  }, [activeMode, disabled, inView]);

  // Live call duration timer
  useEffect(() => {
    if (activeMode !== "voice" || !inView || disabled) return;
    const id = window.setInterval(() => {
      setCallSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeMode, disabled, inView]);

  // Smooth reactive voice waveform ticks
  useEffect(() => {
    if (activeMode !== "voice" || muted || reduced || !inView || disabled) {
      return;
    }
    const id = window.setInterval(() => {
      setWaveTick((prev) => (prev + 1) % 24);
    }, 140);
    return () => window.clearInterval(id);
  }, [activeMode, disabled, inView, muted, reduced]);

  const handleTabKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
      if (disabled) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        const next = (idx + 1) % ISLAND_MODES.length;
        const target = ISLAND_MODES[next];
        if (target) {
          switchMode(target.id);
          tabRefs.current[next]?.focus();
        }
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        const next = (idx - 1 + ISLAND_MODES.length) % ISLAND_MODES.length;
        const target = ISLAND_MODES[next];
        if (target) {
          switchMode(target.id);
          tabRefs.current[next]?.focus();
        }
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        switchMode("idle", "Collapsed to Idle");
      }
    },
    [disabled, switchMode],
  );

  if (state !== "ready") {
    return (
      <ProShell className={className}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Hydrating status island…"
              : state === "error"
                ? "Status telemetry disconnected"
                : "No status stream active"
          }
          detail={
            state === "error"
              ? "Unable to sync real-time island events."
              : state === "empty"
                ? "Connect an event source to animate the status island."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const ringRadius = 11;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - deployProgress / 100);
  const logIndex = Math.min(
    DEPLOY_LOGS.length - 1,
    Math.floor((deployProgress / 100) * DEPLOY_LOGS.length),
  );
  const currentDeployLog = DEPLOY_LOGS[logIndex] ?? DEPLOY_LOGS[0];

  const islandWidthClass =
    activeMode === "idle"
      ? "w-[214px] rounded-full"
      : activeMode === "deploying"
        ? "w-[298px] max-w-full rounded-[24px]"
        : activeMode === "voice"
          ? "w-[310px] max-w-full rounded-[26px]"
          : activeMode === "alert"
            ? "w-[316px] max-w-full rounded-[24px]"
            : "w-[318px] max-w-full rounded-[24px]";

  return (
    <ProShell
      className={`@container flex h-full min-h-[286px] max-w-full flex-col justify-between ${
        disabled ? "pointer-events-none opacity-60" : ""
      } ${className}`}
    >
      <div
        ref={shellRef}
        className="dot-grid-bg relative flex flex-1 flex-col items-center justify-between p-3.5"
      >
        {/* Top Living Dynamic Island Centered in Crisp Viewport Frame */}
        <div className="flex w-full flex-col items-center pt-1">
          <motion.div
            layout
            transition={spring}
            role="region"
            aria-label={`Living status island: ${activeMode}`}
            className={`relative overflow-hidden border border-white/15 bg-[#09090b] text-white shadow-[0_22px_50px_-14px_rgba(0,0,0,0.72),0_0_0_1px_rgba(255,255,255,0.06)_inset] ${islandWidthClass}`}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {/* 1. IDLE STATE */}
              {activeMode === "idle" && (
                <motion.div
                  key="idle"
                  layout
                  initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.92 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.92 }}
                  transition={snappy}
                  className="flex items-center justify-between gap-2.5 px-3.5 py-2"
                >
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      switchMode("actions", "Expanded Quick Actions from Idle")
                    }
                    className="flex min-w-0 flex-1 items-center gap-2 text-left focus:outline-none"
                  >
                    <span className="relative flex h-2 w-2 shrink-0">
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                      <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                    </span>
                    <span className="truncate text-[11.5px] font-semibold tracking-tight text-white">
                      Nudge Edge
                    </span>
                  </button>
                  <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 font-mono text-[9.5px] text-zinc-300">
                    14ms
                  </span>
                </motion.div>
              )}

              {/* 2. DEPLOYING STATE */}
              {activeMode === "deploying" && (
                <motion.div
                  key="deploying"
                  layout
                  initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                  transition={snappy}
                  className="flex items-center gap-2.5 px-3.5 py-2.5"
                >
                  {/* Animated SVG Progress Ring */}
                  <div className="relative flex h-8 w-8 shrink-0 items-center justify-center">
                    <svg
                      width="30"
                      height="30"
                      viewBox="0 0 30 30"
                      className="-rotate-90"
                      aria-hidden="true"
                    >
                      <circle
                        cx="15"
                        cy="15"
                        r={ringRadius}
                        fill="none"
                        stroke="rgba(255,255,255,0.14)"
                        strokeWidth="2.5"
                      />
                      <motion.circle
                        cx="15"
                        cy="15"
                        r={ringRadius}
                        fill="none"
                        stroke={deployProgress >= 100 ? "#10b981" : "#f75001"}
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeDasharray={ringCirc}
                        animate={{ strokeDashoffset: ringOffset }}
                        transition={spring}
                      />
                    </svg>
                    <span className="absolute font-mono text-[8px] font-bold text-white">
                      {deployProgress >= 100 ? (
                        <Check size={11} className="text-emerald-400" />
                      ) : (
                        `${deployProgress}`
                      )}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11.5px] font-semibold text-white">
                        {deployProgress >= 100 ? "Deployed" : "Deploying"}
                      </span>
                      <span className="rounded bg-white/10 px-1 py-px font-mono text-[8.5px] text-zinc-300">
                        main
                      </span>
                    </div>
                    <p className="truncate font-mono text-[9.5px] text-zinc-400">
                      {currentDeployLog}
                    </p>
                  </div>

                  <button
                    type="button"
                    aria-label="Cancel deployment view"
                    onClick={() => {
                      onActionTrigger?.("cancel-deploy");
                      switchMode("idle", "Cancelled deploy monitor");
                    }}
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-zinc-300 transition hover:bg-white/20 hover:text-white"
                  >
                    <X size={12} aria-hidden="true" />
                  </button>
                </motion.div>
              )}

              {/* 3. VOICE CALL STATE */}
              {activeMode === "voice" && (
                <motion.div
                  key="voice"
                  layout
                  initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                  transition={snappy}
                  className="flex items-center justify-between gap-2 px-3 py-2.5"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 text-[10.5px] font-bold text-black">
                      MC
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-[11px] font-semibold text-white">
                        Maya Chen
                      </p>
                      <p className="font-mono text-[9.5px] text-emerald-400">
                        {muted ? "Muted" : formatDuration(callSeconds)}
                      </p>
                    </div>
                  </div>

                  {/* Animated Reactive Waveform Bars */}
                  <div
                    aria-hidden="true"
                    className="flex h-5 items-center gap-[2.5px] px-1"
                  >
                    {WAVE_BASE_HEIGHTS.map((base, idx) => {
                      const dynamicAmp = muted
                        ? 0.18
                        : Math.max(
                            0.24,
                            Math.min(
                              1,
                              base *
                                (0.65 +
                                  0.45 *
                                    Math.abs(
                                      Math.sin(waveTick * 0.65 + idx * 1.15),
                                    )),
                            ),
                          );
                      return (
                        <motion.span
                          key={idx}
                          animate={{
                            height: Math.round(dynamicAmp * 18),
                            opacity: muted ? 0.35 : 0.95,
                          }}
                          transition={
                            reduced ? { duration: 0.01 } : { duration: 0.14 }
                          }
                          className="w-[2.5px] rounded-full bg-emerald-400"
                        />
                      );
                    })}
                  </div>

                  {/* Mute + End Controls */}
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={muted ? "Unmute microphone" : "Mute microphone"}
                      aria-pressed={muted}
                      onClick={() => {
                        setMuted((prev) => {
                          const next = !prev;
                          setTelemetryLine(
                            next ? "Microphone muted" : "Microphone live",
                          );
                          onActionTrigger?.(next ? "mute" : "unmute");
                          return next;
                        });
                      }}
                      className={`flex h-7 w-7 items-center justify-center rounded-full transition ${
                        muted
                          ? "bg-amber-500 text-black"
                          : "bg-white/12 text-white hover:bg-white/20"
                      }`}
                    >
                      {muted ? (
                        <MicOff size={12} aria-hidden="true" />
                      ) : (
                        <Mic size={12} aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      aria-label="End voice call"
                      onClick={() => {
                        onActionTrigger?.("end-call");
                        switchMode(
                          "idle",
                          `Ended voice call (${formatDuration(callSeconds)})`,
                        );
                      }}
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-rose-500 text-white transition hover:bg-rose-400"
                    >
                      <PhoneOff size={12} aria-hidden="true" />
                    </button>
                  </div>
                </motion.div>
              )}

              {/* 4. HIGH-CONTRAST ALERT STATE */}
              {activeMode === "alert" && (
                <motion.div
                  key="alert"
                  layout
                  initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                  transition={snappy}
                  className="px-3.5 py-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-500/20 text-amber-400 ring-1 ring-amber-400/35">
                        <AlertTriangle size={14} aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[11.5px] font-semibold text-white">
                          {alertResolved
                            ? "Failover Active · US-East"
                            : "P99 Latency Spike · EU-West"}
                        </p>
                        <p className="truncate font-mono text-[9.5px] text-amber-300/90">
                          {alertResolved
                            ? "Traffic rerouted · P99 restored 19ms"
                            : "412ms (+280%) · 3 edge pods degraded"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAlertResolved(true);
                        setTelemetryLine("Executed EU-West → US-East failover");
                        onActionTrigger?.("failover");
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-amber-400 px-2.5 py-1 text-[10.5px] font-semibold text-black transition hover:bg-amber-300"
                    >
                      <Zap size={11} aria-hidden="true" />
                      {alertResolved ? "Rerouted" : "Failover"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onActionTrigger?.("ack-alert");
                        switchMode("idle", "Acknowledged incident alert");
                      }}
                      className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-white/10 px-2.5 py-1 text-[10.5px] font-medium text-white transition hover:bg-white/18"
                    >
                      <Check size={11} aria-hidden="true" />
                      Acknowledge
                    </button>
                  </div>
                </motion.div>
              )}

              {/* 5. QUICK ACTIONS 4-BUTTON COMPACT GRID */}
              {activeMode === "actions" && (
                <motion.div
                  key="actions"
                  layout
                  initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                  transition={snappy}
                  className="p-3"
                >
                  <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold text-white">
                      <Sparkles
                        size={12}
                        className="text-[#f75001]"
                        aria-hidden="true"
                      />
                      Quick Studio Actions
                    </span>
                    <button
                      type="button"
                      aria-label="Collapse quick actions"
                      onClick={() => switchMode("idle", "Collapsed Quick Actions")}
                      className="rounded-full p-0.5 text-zinc-400 hover:bg-white/10 hover:text-white"
                    >
                      <X size={12} aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5">
                    {[
                      {
                        id: "quick-deploy",
                        label: "Deploy Now",
                        icon: <Rocket size={12} aria-hidden="true" />,
                        onClick: () => {
                          setDeployProgress(12);
                          onActionTrigger?.("quick-deploy");
                          switchMode(
                            "deploying",
                            "Started production deployment",
                          );
                        },
                      },
                      {
                        id: "quick-snapshot",
                        label: "Snapshot",
                        icon: <Camera size={12} aria-hidden="true" />,
                        onClick: () => {
                          onActionTrigger?.("quick-snapshot");
                          setTelemetryLine("Captured immutable state snapshot");
                        },
                      },
                      {
                        id: "quick-pause",
                        label: "Pause Queue",
                        icon: <PauseCircle size={12} aria-hidden="true" />,
                        onClick: () => {
                          onActionTrigger?.("quick-pause");
                          setTelemetryLine("Paused background worker queue");
                        },
                      },
                      {
                        id: "quick-share",
                        label: "Share Link",
                        icon: <Share2 size={12} aria-hidden="true" />,
                        onClick: () => {
                          onActionTrigger?.("quick-share");
                          setTelemetryLine("Copied signed preview URL");
                        },
                      },
                    ].map((btn) => (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={btn.onClick}
                        className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.06] px-2.5 py-2 text-[11px] font-medium text-zinc-100 transition hover:border-white/25 hover:bg-white/[0.12]"
                      >
                        <span className="text-[#f75001]">{btn.icon}</span>
                        <span className="truncate">{btn.label}</span>
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>

        {/* Live Telemetry Whisper */}
        <div
          aria-live="polite"
          className="my-4 flex items-center justify-center text-center"
        >
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={telemetryLine}
              initial={reduced ? { opacity: 1 } : { opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={snappy}
              className="rounded-full border border-[var(--border)] bg-[var(--surface)]/80 px-3 py-1 font-mono text-[10px] text-[var(--muted)] backdrop-blur-sm"
            >
              {telemetryLine}
            </motion.p>
          </AnimatePresence>
        </div>

        {/* Bottom Interruptible State-Trigger Pills */}
        <div
          role="tablist"
          aria-label="Status island states"
          className="flex max-w-full flex-wrap items-center justify-center gap-1 rounded-2xl border border-[var(--border)] bg-[var(--surface-2)]/85 p-1 backdrop-blur-md"
        >
          {ISLAND_MODES.map((item, idx) => {
            const isSelected = activeMode === item.id;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                type="button"
                role="tab"
                id={`${uid}-tab-${item.id}`}
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                disabled={disabled}
                onClick={() => switchMode(item.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={`relative rounded-xl px-2.5 py-1 text-[10.5px] font-medium transition-colors ${
                  isSelected
                    ? "text-[var(--fg)]"
                    : "text-[var(--muted)] hover:text-[var(--fg-2)]"
                }`}
              >
                {isSelected && (
                  <motion.span
                    layoutId={`${uid}-island-pill`}
                    transition={snappy}
                    className="absolute inset-0 rounded-xl border border-[var(--border-hi)] bg-[var(--surface)] shadow-sm"
                  />
                )}
                <span className="relative z-10">{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </ProShell>
  );
}

export default ProLivingStatusIsland;
