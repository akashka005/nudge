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
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Compass,
  Play,
  Rocket,
  RotateCcw,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type SpotlightTargetId =
  | "command-search"
  | "live-metrics"
  | "deploy-action"
  | "team-presence";

export interface SpotlightTourStep {
  id: string;
  targetId: SpotlightTargetId;
  badge: string;
  title: string;
  description: string;
  shortcut?: string;
}

export interface ProSpotlightTourEngineProps {
  steps?: SpotlightTourStep[];
  active?: boolean;
  defaultActive?: boolean;
  onActiveChange?: (active: boolean) => void;
  stepIndex?: number;
  defaultStepIndex?: number;
  onStepChange?: (index: number) => void;
  onComplete?: () => void;
  title?: string;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

export const DEFAULT_TOUR_STEPS: SpotlightTourStep[] = [
  {
    id: "step-search",
    targetId: "command-search",
    badge: "Navigation",
    title: "Command Search",
    description:
      "Jump to any route, deployment, or environment variable instantly with fuzzy prefix matching.",
    shortcut: "⌘K",
  },
  {
    id: "step-metrics",
    targetId: "live-metrics",
    badge: "Telemetry",
    title: "Live Metrics",
    description:
      "Real-time p99 edge latency, throughput, and error budgets streamed across 38 edge PoPs.",
    shortcut: "G M",
  },
  {
    id: "step-deploy",
    targetId: "deploy-action",
    badge: "Release",
    title: "Deploy Action",
    description:
      "Promote verified preview builds to production with atomic rollback and canary traffic shift.",
    shortcut: "⇧⌘D",
  },
  {
    id: "step-presence",
    targetId: "team-presence",
    badge: "Multiplayer",
    title: "Team Presence",
    description:
      "See teammates inspecting the same release pipeline and follow live cursor sessions.",
    shortcut: "G T",
  },
];

interface MeasuredSpotlight {
  x: number;
  y: number;
  width: number;
  height: number;
  stageWidth: number;
  stageHeight: number;
}

const SPARK_BARS = [38, 52, 46, 68, 62, 74, 88, 79, 92, 84, 96, 90] as const;

const TEAM_MEMBERS = [
  { initials: "AK", name: "Aria Kim", role: "Release Lead", color: "#f75001" },
  { initials: "ML", name: "Mateo Lin", role: "Edge Infra", color: "#0ea5e9" },
  { initials: "SR", name: "Sora Rao", role: "Design Eng", color: "#10b981" },
] as const;

const RELEASE_EVENTS = [
  { id: "ev-1", label: "edge-router@4.2.1", meta: "iad1 · 14ms", ok: true },
  { id: "ev-2", label: "schema-migrate", meta: "verified · 0 locks", ok: true },
  { id: "ev-3", label: "canary-10%", meta: "0.00% 5xx", ok: true },
] as const;

export function ProSpotlightTourEngine({
  steps = DEFAULT_TOUR_STEPS,
  active,
  defaultActive = true,
  onActiveChange,
  stepIndex,
  defaultStepIndex = 0,
  onStepChange,
  onComplete,
  title = "Spotlight Tour Engine",
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProSpotlightTourEngineProps) {
  const uid = useId();
  const maskId = useMemo(
    () => `spotlight-mask-${uid.replace(/[^a-zA-Z0-9_-]/g, "")}`,
    [uid],
  );
  const { spring, snappy, reduced } = useProMotion();

  const [isActive, setIsActive] = useControllable<boolean>(
    active,
    defaultActive,
    onActiveChange,
  );
  const [rawStep, setRawStep] = useControllable<number>(
    stepIndex,
    defaultStepIndex,
    onStepChange,
  );

  const safeStepIndex =
    steps.length > 0 ? Math.min(Math.max(0, rawStep), steps.length - 1) : 0;
  const currentStep = steps[safeStepIndex];

  const stageRef = useRef<HTMLDivElement | null>(null);
  const targetRefs = useRef<Record<SpotlightTargetId, HTMLElement | null>>({
    "command-search": null,
    "live-metrics": null,
    "deploy-action": null,
    "team-presence": null,
  });

  const [measured, setMeasured] = useState<MeasuredSpotlight | null>(null);
  const [deployCount, setDeployCount] = useState(42);
  const [deployFlash, setDeployFlash] = useState(false);
  const [searchDraft, setSearchDraft] = useState("");
  const [presenceExpanded, setPresenceExpanded] = useState(false);
  const [completedOnce, setCompletedOnce] = useState(false);
  const deployTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (deployTimerRef.current) clearTimeout(deployTimerRef.current);
    };
  }, []);

  const measureCurrentTarget = useCallback(() => {
    const stageEl = stageRef.current;
    if (!stageEl || !currentStep) return;
    const targetEl = targetRefs.current[currentStep.targetId];
    if (!targetEl) return;

    const stageBox = stageEl.getBoundingClientRect();
    const targetBox = targetEl.getBoundingClientRect();
    if (stageBox.width === 0 || stageBox.height === 0) return;

    const next: MeasuredSpotlight = {
      x: Math.round((targetBox.left - stageBox.left) * 10) / 10,
      y: Math.round((targetBox.top - stageBox.top) * 10) / 10,
      width: Math.round(targetBox.width * 10) / 10,
      height: Math.round(targetBox.height * 10) / 10,
      stageWidth: Math.round(stageBox.width * 10) / 10,
      stageHeight: Math.round(stageBox.height * 10) / 10,
    };

    setMeasured((prev) => {
      if (
        prev &&
        prev.x === next.x &&
        prev.y === next.y &&
        prev.width === next.width &&
        prev.height === next.height &&
        prev.stageWidth === next.stageWidth &&
        prev.stageHeight === next.stageHeight
      ) {
        return prev;
      }
      return next;
    });
  }, [currentStep]);

  useEffect(() => {
    if (state !== "ready" || !isActive || !currentStep) return;
    const stageEl = stageRef.current;
    if (!stageEl) return;

    const rafId = requestAnimationFrame(() => {
      measureCurrentTarget();
    });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        measureCurrentTarget();
      });
      ro.observe(stageEl);
      const targetEl = targetRefs.current[currentStep.targetId];
      if (targetEl) ro.observe(targetEl);
    }

    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [state, isActive, currentStep, measureCurrentTarget, presenceExpanded]);

  const goNext = useCallback(() => {
    if (disabled || steps.length === 0) return;
    if (safeStepIndex >= steps.length - 1) {
      setIsActive(false);
      setCompletedOnce(true);
      onComplete?.();
      return;
    }
    setRawStep(safeStepIndex + 1);
  }, [disabled, onComplete, safeStepIndex, setIsActive, setRawStep, steps.length]);

  const goPrev = useCallback(() => {
    if (disabled || safeStepIndex <= 0) return;
    setRawStep(safeStepIndex - 1);
  }, [disabled, safeStepIndex, setRawStep]);

  const dismissTour = useCallback(() => {
    if (disabled) return;
    setIsActive(false);
  }, [disabled, setIsActive]);

  const restartTour = useCallback(() => {
    if (disabled || steps.length === 0) return;
    setRawStep(0);
    setIsActive(true);
  }, [disabled, setIsActive, setRawStep, steps.length]);

  const jumpToStep = useCallback(
    (idx: number) => {
      if (disabled || idx < 0 || idx >= steps.length) return;
      setRawStep(idx);
      if (!isActive) setIsActive(true);
    },
    [disabled, isActive, setIsActive, setRawStep, steps.length],
  );

  const handleStageKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (disabled || !isActive) return;
      const targetTag = (e.target as HTMLElement | null)?.tagName;
      if (targetTag === "INPUT" || targetTag === "TEXTAREA") return;

      if (e.key === "ArrowRight") {
        e.preventDefault();
        goNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goPrev();
      } else if (e.key === "Escape") {
        e.preventDefault();
        dismissTour();
      }
    },
    [disabled, dismissTour, goNext, goPrev, isActive],
  );

  const handleDeployClick = useCallback(() => {
    if (disabled) return;
    setDeployCount((c) => c + 1);
    setDeployFlash(true);
    if (deployTimerRef.current) clearTimeout(deployTimerRef.current);
    deployTimerRef.current = setTimeout(() => setDeployFlash(false), 1600);
  }, [disabled]);

  const setTargetRef = useCallback(
    (id: SpotlightTargetId) => (el: HTMLElement | null) => {
      targetRefs.current[id] = el;
    },
    [],
  );

  const coachmarkPosition = useMemo(() => {
    if (!measured) {
      return {
        left: 12,
        top: 132,
        width: 288,
        placement: "bottom" as const,
        arrowOffset: 44,
      };
    }

    const pad = 12;
    const cardWidth = Math.min(286, Math.max(220, measured.stageWidth - pad * 2));
    const estimatedCardHeight = 166;
    const cutoutPad = 6;
    const spaceBelow =
      measured.stageHeight - (measured.y + measured.height + cutoutPad);
    const spaceAbove = measured.y - cutoutPad;

    const placeAbove = spaceBelow < estimatedCardHeight + 12 && spaceAbove > spaceBelow;
    const targetCenterX = measured.x + measured.width / 2;
    const rawLeft = targetCenterX - cardWidth / 2;
    const clampedLeft = Math.max(
      pad,
      Math.min(rawLeft, measured.stageWidth - cardWidth - pad),
    );
    const arrowOffset = Math.max(
      18,
      Math.min(cardWidth - 18, targetCenterX - clampedLeft),
    );

    const top = placeAbove
      ? Math.max(pad, measured.y - cutoutPad - estimatedCardHeight - 10)
      : Math.min(
          Math.max(pad, measured.stageHeight - estimatedCardHeight - pad),
          measured.y + measured.height + cutoutPad + 10,
        );

    return {
      left: clampedLeft,
      top,
      width: cardWidth,
      placement: placeAbove ? ("top" as const) : ("bottom" as const),
      arrowOffset,
    };
  }, [measured]);

  if (state !== "ready") {
    return (
      <ProShell className={className}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Calibrating spotlight targets"
              : state === "empty"
                ? "No tour steps configured"
                : "Unable to mount spotlight tour"
          }
          detail={
            state === "empty"
              ? "Pass at least one step to guide users through workspace highlights."
              : state === "error"
                ? "Target measurement observer failed to initialize."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const progressPct =
    steps.length > 0 ? ((safeStepIndex + 1) / steps.length) * 100 : 0;
  const isLastStep = safeStepIndex === steps.length - 1;
  const cutoutPad = 6;

  return (
    <ProShell
      className={`@container select-none ${disabled ? "pointer-events-none opacity-60" : ""} ${className}`}
    >
      {/* Top Engine Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3.5 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
            <Compass size={13} />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
              {title}
            </p>
            <p className="truncate text-[10.5px] text-[var(--muted)]">
              {isActive && currentStep
                ? `Active · Step ${safeStepIndex + 1} of ${steps.length}`
                : completedOnce
                  ? "Tour completed · workspace interactive"
                  : "Interactive workspace · tour paused"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {isActive ? (
            <button
              type="button"
              onClick={dismissTour}
              disabled={disabled}
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
            >
              <X size={11} />
              Exit
            </button>
          ) : (
            <button
              type="button"
              onClick={restartTour}
              disabled={disabled || steps.length === 0}
              className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-fg)] shadow-sm transition hover:brightness-110"
            >
              {completedOnce ? <RotateCcw size={11} /> : <Play size={11} />}
              Restart Tour
            </button>
          )}
        </div>
      </div>

      {/* Self-Contained Mini Workspace Stage */}
      <div
        ref={stageRef}
        tabIndex={0}
        onKeyDown={handleStageKeyDown}
        role="region"
        aria-label="Interactive workspace spotlight tour stage"
        className="relative min-h-[428px] w-full overflow-hidden bg-[var(--canvas)] p-3 focus-visible:outline-none @md:min-h-[436px] @md:p-4"
      >
        {/* Subtle Dot Matrix Backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(var(--border-hi) 1px, transparent 1px)",
            backgroundSize: "18px 18px",
          }}
        />

        {/* Workspace Chrome */}
        <div className="relative z-0 flex flex-col gap-3">
          {/* Top Mini Workspace Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-sm">
            {/* Target 1: Command Search */}
            <div
              ref={setTargetRef("command-search")}
              className="flex min-w-0 flex-1 items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5 transition hover:border-[var(--border-hi)]"
            >
              <Search size={12} className="shrink-0 text-[var(--muted)]" />
              <input
                type="text"
                value={searchDraft}
                onChange={(e) => setSearchDraft(e.target.value)}
                disabled={disabled || isActive}
                placeholder="Command Search..."
                aria-label="Command Search"
                className="min-w-0 flex-1 bg-transparent text-[11.5px] text-[var(--fg)] placeholder:text-[var(--muted)] focus:outline-none"
              />
              <kbd className="hidden shrink-0 rounded border border-[var(--border)] bg-[var(--surface)] px-1 py-0.5 font-mono text-[9.5px] text-[var(--muted)] @sm:inline-block">
                ⌘K
              </kbd>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {/* Target 4: Team Presence */}
              <button
                ref={setTargetRef("team-presence")}
                type="button"
                onClick={() => setPresenceExpanded((p) => !p)}
                disabled={disabled}
                aria-label="Team Presence"
                aria-expanded={presenceExpanded}
                className="relative flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-[11px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)]"
              >
                <span className="flex -space-x-1.5">
                  {TEAM_MEMBERS.map((member) => (
                    <span
                      key={member.initials}
                      title={`${member.name} · ${member.role}`}
                      style={{ backgroundColor: member.color }}
                      className="flex h-5 w-5 items-center justify-center rounded-full border border-[var(--surface)] text-[8.5px] font-bold text-white"
                    >
                      {member.initials}
                    </span>
                  ))}
                </span>
                <span className="hidden items-center gap-1 text-[10.5px] @sm:inline-flex">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  <span className="text-[var(--fg)]">3</span>
                </span>
              </button>

              {/* Target 3: Deploy Action */}
              <button
                ref={setTargetRef("deploy-action")}
                type="button"
                onClick={handleDeployClick}
                disabled={disabled}
                aria-label="Deploy Action"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-2.5 py-1.5 text-[11px] font-semibold text-[var(--accent-fg)] shadow-sm transition hover:brightness-110 active:scale-[0.98]"
              >
                {deployFlash ? (
                  <>
                    <Check size={12} />
                    <span>Live #{deployCount}</span>
                  </>
                ) : (
                  <>
                    <Rocket size={12} />
                    <span>Deploy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Optional Presence Drawer (Interactive when tour dismissed) */}
          <AnimatePresence initial={false}>
            {presenceExpanded && !isActive && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={snappy}
                className="overflow-hidden"
              >
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[11px]">
                  <Users size={12} className="text-[var(--accent)]" />
                  <span className="font-medium text-[var(--fg)]">
                    Active collaborators:
                  </span>
                  {TEAM_MEMBERS.map((m) => (
                    <span
                      key={m.initials}
                      className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[10.5px] text-[var(--fg-2)]"
                    >
                      {m.name} ({m.role})
                    </span>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Target 2: Live Metrics Card */}
          <div
            ref={setTargetRef("live-metrics")}
            className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm"
          >
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Activity size={13} className="text-[var(--accent)]" />
                <span className="text-[11.5px] font-semibold text-[var(--fg)]">
                  Live Metrics
                </span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-500">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                99.98% SLA
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5">
                <p className="text-[9.5px] uppercase tracking-wider text-[var(--muted)]">
                  p99 Latency
                </p>
                <p className="font-mono text-[13px] font-semibold text-[var(--fg)]">
                  18.4ms
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5">
                <p className="text-[9.5px] uppercase tracking-wider text-[var(--muted)]">
                  Throughput
                </p>
                <p className="font-mono text-[13px] font-semibold text-[var(--fg)]">
                  4.2k/s
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1.5">
                <p className="text-[9.5px] uppercase tracking-wider text-[var(--muted)]">
                  Build
                </p>
                <p className="font-mono text-[13px] font-semibold text-[var(--fg)]">
                  v4.{deployCount}
                </p>
              </div>
            </div>

            {/* Mini Sparkline Bars */}
            <div
              aria-hidden="true"
              className="mt-2.5 flex h-8 items-end gap-1 rounded-lg bg-[var(--surface-2)]/70 px-2 py-1.5"
            >
              {SPARK_BARS.map((heightPct, idx) => (
                <div
                  key={idx}
                  className="flex-1 rounded-sm transition-all"
                  style={{
                    height: `${heightPct}%`,
                    backgroundColor:
                      idx >= SPARK_BARS.length - 3
                        ? "var(--accent)"
                        : "var(--border-hi)",
                  }}
                />
              ))}
            </div>
          </div>

          {/* Release Pipeline Context Panel (keeps breathing room for floating coachmark) */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)]/90 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[var(--fg-2)]">
                Edge Rollout Pipeline
              </span>
              <span className="font-mono text-[10px] text-[var(--muted)]">
                38 PoPs synced
              </span>
            </div>
            <div className="space-y-1.5">
              {RELEASE_EVENTS.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)]/70 px-2.5 py-1.5 text-[11px]"
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <CheckCircle2
                      size={12}
                      className="shrink-0 text-emerald-500"
                    />
                    <span className="truncate font-mono text-[10.5px] text-[var(--fg)]">
                      {ev.label}
                    </span>
                  </div>
                  <span className="shrink-0 font-mono text-[10px] text-[var(--muted)]">
                    {ev.meta}
                  </span>
                </div>
              ))}
            </div>

            {/* Quick Step Jump Bar when Tour is Idle */}
            {!isActive && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 border-t border-[var(--border)] pt-2">
                <span className="text-[10.5px] text-[var(--muted)]">
                  Inspect step:
                </span>
                <div className="flex flex-wrap items-center gap-1">
                  {steps.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => jumpToStep(idx)}
                      className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-medium text-[var(--fg-2)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    >
                      {idx + 1}. {s.title}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* SVG Mask Dark Backdrop + Spring Cutout */}
        <AnimatePresence>
          {isActive && currentStep && (
            <motion.div
              key="spotlight-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: reduced ? 0.01 : 0.2 }}
              className="pointer-events-auto absolute inset-0 z-10"
              aria-hidden="false"
            >
              {measured ? (
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full"
                >
                  <defs>
                    <mask id={maskId}>
                      <rect x="0" y="0" width="100%" height="100%" fill="white" />
                      <motion.rect
                        initial={false}
                        animate={{
                          x: Math.max(0, measured.x - cutoutPad),
                          y: Math.max(0, measured.y - cutoutPad),
                          width: measured.width + cutoutPad * 2,
                          height: measured.height + cutoutPad * 2,
                          rx: 12,
                          ry: 12,
                        }}
                        transition={spring}
                        fill="black"
                      />
                    </mask>
                  </defs>
                  <rect
                    x="0"
                    y="0"
                    width="100%"
                    height="100%"
                    fill="rgba(4, 4, 8, 0.68)"
                    mask={`url(#${maskId})`}
                  />
                </svg>
              ) : (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-black/60"
                />
              )}

              {/* Spring-Animated Accent Cutout Halo Ring */}
              {measured && (
                <motion.div
                  aria-hidden="true"
                  initial={false}
                  animate={{
                    x: Math.max(0, measured.x - cutoutPad),
                    y: Math.max(0, measured.y - cutoutPad),
                    width: measured.width + cutoutPad * 2,
                    height: measured.height + cutoutPad * 2,
                  }}
                  transition={spring}
                  className="pointer-events-none absolute top-0 left-0 rounded-[12px] border-[1.5px] border-[var(--accent)] shadow-[0_0_0_3px_var(--accent-soft)]"
                />
              )}

              {/* Floating Coachmark Card */}
              <motion.div
                role="dialog"
                aria-modal="false"
                aria-label={`Tour step ${safeStepIndex + 1} of ${steps.length}: ${currentStep.title}`}
                initial={false}
                animate={{
                  x: coachmarkPosition.left,
                  y: coachmarkPosition.top,
                  width: coachmarkPosition.width,
                }}
                transition={spring}
                className="absolute top-0 left-0 z-20 rounded-xl border border-[var(--border-hi)] bg-[var(--surface)] p-3 shadow-2xl"
              >
                {/* Directional Pointer Caret */}
                <motion.span
                  aria-hidden="true"
                  initial={false}
                  animate={{ left: coachmarkPosition.arrowOffset - 5 }}
                  transition={spring}
                  className={`absolute h-2.5 w-2.5 rotate-45 border-[var(--border-hi)] bg-[var(--surface)] ${
                    coachmarkPosition.placement === "bottom"
                      ? "-top-[6px] border-t border-l"
                      : "-bottom-[6px] border-r border-b"
                  }`}
                />

                {/* Top Meta Row */}
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent)]">
                      <Sparkles size={10} />
                      {currentStep.badge}
                    </span>
                    {currentStep.shortcut && (
                      <kbd className="rounded border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[9.5px] text-[var(--muted)]">
                        {currentStep.shortcut}
                      </kbd>
                    )}
                  </div>
                  <span className="font-mono text-[10.5px] font-semibold text-[var(--muted)]">
                    {safeStepIndex + 1} / {steps.length}
                  </span>
                </div>

                {/* Progress Bar */}
                <div className="mb-2.5 h-1 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
                  <motion.div
                    initial={false}
                    animate={{ width: `${progressPct}%` }}
                    transition={spring}
                    className="h-full rounded-full bg-[var(--accent)]"
                  />
                </div>

                {/* Step Copy */}
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={currentStep.id}
                    initial={reduced ? { opacity: 1 } : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                    transition={snappy}
                  >
                    <h3 className="text-[13px] font-semibold tracking-tight text-[var(--fg)]">
                      {currentStep.title}
                    </h3>
                    <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--muted)]">
                      {currentStep.description}
                    </p>
                  </motion.div>
                </AnimatePresence>

                {/* Step Dots + Controls */}
                <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5">
                  <div className="flex items-center gap-1" role="tablist" aria-label="Tour steps">
                    {steps.map((step, idx) => {
                      const activeDot = idx === safeStepIndex;
                      return (
                        <button
                          key={step.id}
                          type="button"
                          role="tab"
                          aria-selected={activeDot}
                          aria-label={`Go to step ${idx + 1}: ${step.title}`}
                          onClick={() => jumpToStep(idx)}
                          className={`h-1.5 rounded-full transition-all ${
                            activeDot
                              ? "w-4 bg-[var(--accent)]"
                              : "w-1.5 bg-[var(--surface-3)] hover:bg-[var(--muted)]"
                          }`}
                        />
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={goPrev}
                      disabled={safeStepIndex === 0}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] px-2 py-1 text-[11px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)] disabled:opacity-40"
                    >
                      <ArrowLeft size={11} />
                      Back
                    </button>
                    <button
                      type="button"
                      onClick={goNext}
                      className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-fg)] transition hover:brightness-110"
                    >
                      {isLastStep ? (
                        <>
                          Finish
                          <Check size={11} />
                        </>
                      ) : (
                        <>
                          Next
                          <ArrowRight size={11} />
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Keyboard Hint */}
                <div className="mt-2 flex items-center justify-between text-[9.5px] text-[var(--muted-2)]">
                  <span>Use ← → keys to step</span>
                  <span>Esc to exit</span>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ProShell>
  );
}

export default ProSpotlightTourEngine;
