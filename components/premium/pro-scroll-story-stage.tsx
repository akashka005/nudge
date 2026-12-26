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
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  GitBranch,
  Layers,
  Radio,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Terminal,
  Webhook,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type StoryChapterId = "capture" | "orchestrate" | "verify" | "ship";

export interface StoryChapter {
  id: StoryChapterId;
  index: string;
  label: string;
  title: string;
  summary: string;
  metricLabel: string;
  metricValue: string;
  tags: string[];
}

export interface ProScrollStoryStageProps {
  title?: string;
  chapters?: StoryChapter[];
  activeChapterId?: StoryChapterId;
  defaultChapterId?: StoryChapterId;
  onChapterChange?: (id: StoryChapterId) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

export const DEFAULT_STORY_CHAPTERS: StoryChapter[] = [
  {
    id: "capture",
    index: "01",
    label: "Capture",
    title: "Zero-latency signal ingestion",
    summary:
      "Stream structured events from Edge SDKs, webhooks, and CLI emitters into a strongly typed schema buffer with deterministic ordering.",
    metricLabel: "Ingest P99",
    metricValue: "4.2 ms",
    tags: ["Edge SDK", "Webhooks", "Schema Lock"],
  },
  {
    id: "orchestrate",
    index: "02",
    label: "Orchestrate",
    title: "Deterministic workflow graphs",
    summary:
      "Route payloads across isolated compute stages with automatic fan-out, idempotent retries, and sub-frame state checkpointing.",
    metricLabel: "Fan-out Parallelism",
    metricValue: "64x",
    tags: ["DAG Planner", "Idempotent", "Zero Cold Start"],
  },
  {
    id: "verify",
    index: "03",
    label: "Verify",
    title: "Automated contract safety gates",
    summary:
      "Assert response schemas, latency budgets, and visual accessibility invariants before a single byte promotes to production traffic.",
    metricLabel: "Gate Coverage",
    metricValue: "100%",
    tags: ["Schema Diff", "P99 SLO", "WCAG AA"],
  },
  {
    id: "ship",
    index: "04",
    label: "Ship",
    title: "Atomic global edge rollouts",
    summary:
      "Promote verified builds across 34 regions with progressive canary splits and single-click instant rollback if anomaly thresholds trigger.",
    metricLabel: "Global Propagation",
    metricValue: "280 ms",
    tags: ["Canary Split", "34 POPs", "Instant Rollback"],
  },
];

interface CaptureSource {
  id: string;
  label: string;
  rate: string;
}

const CAPTURE_SOURCES: CaptureSource[] = [
  { id: "sdk", label: "Edge SDK", rate: "1.8k/s" },
  { id: "hook", label: "Webhooks", rate: "640/s" },
  { id: "cli", label: "CLI Stream", rate: "190/s" },
];

interface DagNode {
  id: string;
  label: string;
  latency: string;
  detail: string;
}

const DAG_NODES: DagNode[] = [
  { id: "trigger", label: "Trigger", latency: "2ms", detail: "Validates HMAC + dedupes key" },
  { id: "plan", label: "Planner", latency: "11ms", detail: "Resolves 3 parallel branch shards" },
  { id: "guard", label: "Policy", latency: "6ms", detail: "Enforces quota & token ceiling" },
  { id: "fanout", label: "Fan-Out", latency: "9ms", detail: "Dispatches to edge worker pool" },
];

interface VerifyCheck {
  id: string;
  label: string;
  metric: string;
}

const VERIFY_CHECKS: VerifyCheck[] = [
  { id: "schema", label: "Strict Schema Contract", metric: "0 drifts" },
  { id: "slo", label: "P99 Latency Ceiling", metric: "14ms < 50ms" },
  { id: "diff", label: "Snapshot Regression", metric: "48/48 pass" },
  { id: "a11y", label: "Contrast & ARIA Audit", metric: "WCAG AA" },
];

const ROLLOUT_STAGES = [
  { id: "canary", label: "Canary 10%", regions: "4 POPs", pct: 10 },
  { id: "staged", label: "Staged 50%", regions: "17 POPs", pct: 50 },
  { id: "global", label: "Global 100%", regions: "34 POPs", pct: 100 },
] as const;

function CaptureDiagram({
  disabled,
  reduced,
}: {
  disabled: boolean;
  reduced: boolean;
}) {
  const [enabledMap, setEnabledMap] = useState<Record<string, boolean>>({
    sdk: true,
    hook: true,
    cli: true,
  });

  const activeCount = Object.values(enabledMap).filter(Boolean).length;

  return (
    <div className="flex h-full flex-col justify-between gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[var(--fg-2)]">
          <Radio size={11} className="text-[var(--accent)]" aria-hidden="true" />
          INGEST PIPELINE
        </span>
        <span className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 font-mono text-[9.5px] tabular-nums text-[var(--muted)]">
          {activeCount}/3 streams live
        </span>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,0.85fr)] items-center gap-2">
        <div className="space-y-1.5">
          {CAPTURE_SOURCES.map((src) => {
            const on = enabledMap[src.id];
            return (
              <button
                key={src.id}
                type="button"
                disabled={disabled}
                aria-pressed={on}
                onClick={() =>
                  setEnabledMap((prev) => ({ ...prev, [src.id]: !prev[src.id] }))
                }
                className={`flex w-full items-center justify-between gap-1.5 rounded-lg border px-2 py-1.5 text-left transition ${
                  on
                    ? "border-[var(--accent)]/45 bg-[var(--accent-soft)] text-[var(--fg)]"
                    : "border-[var(--border)] bg-[var(--surface-2)]/70 text-[var(--muted)]"
                } disabled:cursor-not-allowed`}
              >
                <span className="inline-flex items-center gap-1.5 text-[10.5px] font-medium">
                  {src.id === "sdk" ? (
                    <Cpu size={11} aria-hidden="true" />
                  ) : src.id === "hook" ? (
                    <Webhook size={11} aria-hidden="true" />
                  ) : (
                    <Terminal size={11} aria-hidden="true" />
                  )}
                  <span className="truncate">{src.label}</span>
                </span>
                <span className="font-mono text-[9.5px] tabular-nums">
                  {on ? src.rate : "OFF"}
                </span>
              </button>
            );
          })}
        </div>

        {/* Animated Signal Bridge SVG */}
        <svg
          viewBox="0 0 54 96"
          className="h-24 w-11 shrink-0 overflow-visible"
          aria-hidden="true"
        >
          {[16, 48, 80].map((y, idx) => {
            const src = CAPTURE_SOURCES[idx];
            const active = enabledMap[src.id];
            const pathD = `M 2 ${y} C 26 ${y}, 26 48, 52 48`;
            return (
              <g key={src.id}>
                <path
                  d={pathD}
                  fill="none"
                  stroke={active ? "var(--accent)" : "var(--border-hi)"}
                  strokeOpacity={active ? 0.6 : 0.35}
                  strokeWidth={1.6}
                  strokeDasharray={active ? undefined : "3 3"}
                />
                {active && !reduced && (
                  <motion.circle
                    r={2.8}
                    fill="var(--accent)"
                    initial={{ cx: 2, cy: y }}
                    animate={{ cx: [2, 27, 52], cy: [y, (y + 48) / 2, 48] }}
                    transition={{
                      duration: 1.35 + idx * 0.2,
                      repeat: Infinity,
                      ease: "easeInOut",
                      delay: idx * 0.25,
                    }}
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* Unified Buffer Sink */}
        <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--border-hi)] bg-[var(--surface-2)] p-2.5 text-center">
          <span className="mb-1 flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent)] text-[var(--accent-fg)]">
            <Layers size={13} aria-hidden="true" />
          </span>
          <span className="text-[11px] font-semibold text-[var(--fg)]">
            Schema Bus
          </span>
          <span className="mt-0.5 font-mono text-[9.5px] tabular-nums text-[var(--muted)]">
            {activeCount === 0
              ? "Idle"
              : `${(activeCount * 876).toLocaleString()} ev/s`}
          </span>
        </div>
      </div>

      <p className="text-[10px] text-[var(--muted)]">
        Click any ingest stream above to toggle live signal routing.
      </p>
    </div>
  );
}

function OrchestrateDiagram({ disabled }: { disabled: boolean }) {
  const [selectedId, setSelectedId] = useState<string>("plan");
  const activeNode =
    DAG_NODES.find((n) => n.id === selectedId) ?? DAG_NODES[0];

  return (
    <div className="flex h-full flex-col justify-between gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[var(--fg-2)]">
          <GitBranch size={11} className="text-[var(--accent)]" aria-hidden="true" />
          WORKFLOW DAG
        </span>
        <span className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 font-mono text-[9.5px] tabular-nums text-[var(--muted)]">
          Total 28ms
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {DAG_NODES.map((node, idx) => {
          const active = node.id === selectedId;
          return (
            <button
              key={node.id}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => setSelectedId(node.id)}
              className={`group flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                  : "border-[var(--border)] bg-[var(--surface-2)]/70 hover:border-[var(--border-hi)]"
              } disabled:cursor-not-allowed`}
            >
              <div className="flex w-full items-center justify-between gap-1">
                <span className="font-mono text-[9.5px] font-semibold text-[var(--muted)]">
                  0{idx + 1}
                </span>
                <span
                  className={`font-mono text-[9.5px] font-semibold tabular-nums ${
                    active ? "text-[var(--accent)]" : "text-[var(--fg-2)]"
                  }`}
                >
                  {node.latency}
                </span>
              </div>
              <span className="mt-1 text-[11.5px] font-semibold text-[var(--fg)]">
                {node.label}
              </span>
            </button>
          );
        })}
      </div>

      <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)]/80 px-2.5 py-2 text-[10.5px]">
        <span className="font-mono font-semibold text-[var(--accent)]">
          {activeNode.label}:
        </span>{" "}
        <span className="text-[var(--fg-2)]">{activeNode.detail}</span>
      </div>
    </div>
  );
}

function VerifyDiagram({
  disabled,
  reduced,
}: {
  disabled: boolean;
  reduced: boolean;
}) {
  const [runCount, setRunCount] = useState(1);
  const [verifying, setVerifying] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleRerun = () => {
    if (disabled || verifying) return;
    if (reduced) {
      setRunCount((c) => c + 1);
      return;
    }
    setVerifying(true);
    timerRef.current = window.setTimeout(() => {
      setVerifying(false);
      setRunCount((c) => c + 1);
    }, 520);
  };

  return (
    <div className="flex h-full flex-col justify-between gap-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[var(--fg-2)]">
          <ShieldCheck
            size={11}
            className="text-[var(--accent)]"
            aria-hidden="true"
          />
          CONTRACT GATES · RUN #{runCount}
        </span>

        <button
          type="button"
          disabled={disabled || verifying}
          onClick={handleRerun}
          className="inline-flex items-center gap-1 rounded-full border border-[var(--border-hi)] bg-[var(--surface-2)] px-2 py-0.5 text-[10px] font-medium text-[var(--fg)] transition hover:border-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <RefreshCw
            size={10}
            aria-hidden="true"
            className={verifying ? "animate-spin" : ""}
          />
          <span>{verifying ? "Checking…" : "Re-verify"}</span>
        </button>
      </div>

      <ul className="space-y-1.5">
        {VERIFY_CHECKS.map((chk, idx) => (
          <motion.li
            key={`${chk.id}-${runCount}`}
            initial={reduced ? false : { opacity: 0.45, x: -4 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.22, delay: reduced ? 0 : idx * 0.05 }}
            className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)]/75 px-2.5 py-1.5"
          >
            <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-[var(--fg)]">
              <CheckCircle2
                size={12}
                aria-hidden="true"
                className={
                  verifying ? "text-[var(--muted)]" : "text-emerald-500"
                }
              />
              <span className="truncate">{chk.label}</span>
            </span>
            <span className="shrink-0 font-mono text-[9.5px] font-semibold tabular-nums text-[var(--fg-2)]">
              {verifying ? "…" : chk.metric}
            </span>
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

function ShipDiagram({ disabled }: { disabled: boolean }) {
  const { spring } = useProMotion();
  const [stageIdx, setStageIdx] = useState(1);
  const current = ROLLOUT_STAGES[stageIdx];

  return (
    <div className="flex h-full flex-col justify-between gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[var(--fg-2)]">
          <Rocket size={11} className="text-[var(--accent)]" aria-hidden="true" />
          EDGE ROLLOUT RING
        </span>
        <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[9.5px] font-semibold tabular-nums text-[var(--accent)]">
          {current.regions}
        </span>
      </div>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between">
          <span className="text-[12px] font-semibold text-[var(--fg)]">
            {current.label}
          </span>
          <span className="font-mono text-[18px] font-semibold tabular-nums text-[var(--fg)]">
            {current.pct}%
          </span>
        </div>

        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-3)]">
          <motion.div
            animate={{ width: `${current.pct}%` }}
            transition={spring}
            className="h-full rounded-full bg-[var(--accent)]"
          />
        </div>
      </div>

      <div
        role="group"
        aria-label="Select canary traffic rollout stage"
        className="grid grid-cols-3 gap-1.5"
      >
        {ROLLOUT_STAGES.map((st, idx) => {
          const active = idx === stageIdx;
          return (
            <button
              key={st.id}
              type="button"
              disabled={disabled}
              aria-pressed={active}
              onClick={() => setStageIdx(idx)}
              className={`rounded-lg border px-2 py-1.5 font-mono text-[10px] font-semibold transition ${
                active
                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                  : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-2)] hover:border-[var(--border-hi)]"
              } disabled:cursor-not-allowed`}
            >
              {st.pct}%
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function ProScrollStoryStage({
  title = "Interactive Architecture Walkthrough",
  chapters = DEFAULT_STORY_CHAPTERS,
  activeChapterId,
  defaultChapterId = "capture",
  onChapterChange,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProScrollStoryStageProps) {
  const uid = useId();
  const { spring, fluid, reduced } = useProMotion();

  const safeChapters = useMemo(
    () => (chapters.length > 0 ? chapters : DEFAULT_STORY_CHAPTERS),
    [chapters],
  );
  const resolvedDefault = safeChapters.some((c) => c.id === defaultChapterId)
    ? defaultChapterId
    : safeChapters[0].id;

  const [currentId, setCurrentId] = useControllable<StoryChapterId>(
    activeChapterId,
    resolvedDefault,
    onChapterChange,
  );

  const scrollViewportRef = useRef<HTMLDivElement | null>(null);
  const railFillRef = useRef<HTMLDivElement | null>(null);
  const progressTextRef = useRef<HTMLSpanElement | null>(null);
  const chapterRefs = useRef<Record<string, HTMLElement | null>>({});
  const lockUntilRef = useRef<number>(0);

  const activeIdx = Math.max(
    0,
    safeChapters.findIndex((c) => c.id === currentId),
  );
  const activeChapter = safeChapters[activeIdx] ?? safeChapters[0];

  const jumpToChapter = useCallback(
    (id: StoryChapterId) => {
      if (disabled) return;
      setCurrentId(id);
      const viewport = scrollViewportRef.current;
      const target = chapterRefs.current[id];
      if (viewport && target) {
        lockUntilRef.current = performance.now() + 480;
        // Compute offset inside scroll container cleanly
        const vpRect = viewport.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        const isStacked = viewport.clientWidth < 620;
        const stickyOffset = isStacked ? 205 : 18;
        const desiredTop =
          viewport.scrollTop + (targetRect.top - vpRect.top) - stickyOffset;
        viewport.scrollTo({
          top: Math.max(0, desiredTop),
          behavior: reduced ? "auto" : "smooth",
        });
      }
    },
    [disabled, reduced, setCurrentId],
  );

  const handleViewportScroll = useCallback(() => {
    const viewport = scrollViewportRef.current;
    if (!viewport) return;
    const maxScroll = Math.max(1, viewport.scrollHeight - viewport.clientHeight);
    const pct = Math.max(0, Math.min(1, viewport.scrollTop / maxScroll));

    if (railFillRef.current) {
      railFillRef.current.style.transform = `scaleY(${Math.max(0.06, pct)})`;
    }
    if (progressTextRef.current) {
      progressTextRef.current.textContent = `${Math.round(pct * 100)}%`;
    }

    if (performance.now() < lockUntilRef.current) return;

    const vpRect = viewport.getBoundingClientRect();
    const anchorY = vpRect.top + (viewport.clientWidth < 620 ? 225 : vpRect.height * 0.34);

    let closestId: StoryChapterId = safeChapters[0].id;
    let bestDist = Infinity;

    for (let i = 0; i < safeChapters.length; i++) {
      const ch = safeChapters[i];
      const node = chapterRefs.current[ch.id];
      if (!node) continue;
      const rect = node.getBoundingClientRect();
      const center = rect.top + rect.height * 0.35;
      const dist = Math.abs(center - anchorY);
      if (dist < bestDist) {
        bestDist = dist;
        closestId = ch.id;
      }
    }

    if (closestId !== currentId) {
      setCurrentId(closestId);
    }
  }, [currentId, safeChapters, setCurrentId]);

  const stepChapter = useCallback(
    (delta: number) => {
      if (disabled) return;
      const nextIdx =
        (activeIdx + delta + safeChapters.length) % safeChapters.length;
      jumpToChapter(safeChapters[nextIdx].id);
    },
    [activeIdx, disabled, jumpToChapter, safeChapters],
  );

  const handlePillKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (disabled) return;
      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        stepChapter(1);
      } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        stepChapter(-1);
      }
    },
    [disabled, stepChapter],
  );

  if (state !== "ready") {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Hydrating interactive story chapters…"
              : state === "error"
                ? "Story stage failed to initialize"
                : "No product chapters provided"
          }
          detail={
            state === "error"
              ? "Unable to bind scroll observers for the narrative stage."
              : state === "empty"
                ? "Supply at least one chapter to render the story stage."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  return (
    <ProShell
      className={`@container flex h-full min-h-[340px] max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      {/* Top Chapter Navigation Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/75 px-3 py-2 @[580px]:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="rounded-md border border-[var(--border-hi)] bg-[var(--accent-soft)] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[var(--accent)]">
            {activeChapter.index}/0{safeChapters.length}
          </span>
          <h3 className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
            {title}
          </h3>
        </div>

        {/* Chapter Pills + Stepper */}
        <div className="flex items-center gap-1.5">
          <div
            role="tablist"
            aria-label="Product story chapters"
            onKeyDown={handlePillKeyDown}
            className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5"
          >
            {safeChapters.map((ch) => {
              const selected = ch.id === currentId;
              return (
                <button
                  key={ch.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  disabled={disabled}
                  onClick={() => jumpToChapter(ch.id)}
                  className={`relative rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors @[540px]:px-2.5 @[540px]:text-[10.5px] ${
                    selected
                      ? "text-[var(--fg)]"
                      : "text-[var(--muted)] hover:text-[var(--fg-2)]"
                  } disabled:cursor-not-allowed`}
                >
                  {selected && (
                    <motion.span
                      layoutId={`${uid}-chapter-pill`}
                      transition={spring}
                      className="absolute inset-0 rounded-full border border-[var(--border-hi)] bg-[var(--surface-3)]"
                    />
                  )}
                  <span className="relative z-10 inline-flex items-center gap-1">
                    <span className="font-mono text-[9.5px] opacity-70">
                      {ch.index}
                    </span>
                    <span className="hidden @[440px]:inline">{ch.label}</span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="inline-flex items-center gap-0.5">
            <button
              type="button"
              disabled={disabled}
              aria-label="Previous chapter"
              onClick={() => stepChapter(-1)}
              className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed"
            >
              <ChevronUp size={12} aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={disabled}
              aria-label="Next chapter"
              onClick={() => stepChapter(1)}
              className="flex h-6 w-6 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed"
            >
              <ChevronDown size={12} aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Self-Contained Scrollable Narrative Viewport */}
      <div
        ref={scrollViewportRef}
        onScroll={handleViewportScroll}
        tabIndex={0}
        aria-label="Scrollable product story chapters"
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-[var(--canvas)]/35"
        style={{ maxHeight: "520px" }}
      >
        <div className="grid grid-cols-1 items-start gap-3 p-3 @[620px]:grid-cols-[minmax(0,1fr)_minmax(0,1.12fr)] @[620px]:gap-5 @[620px]:p-5">
          {/* Sticky Interactive Visual Stage (pins top on compact cards, pins right on wide stages) */}
          <aside
            aria-label={`Interactive technical diagram for ${activeChapter.label}`}
            className="sticky top-0 z-20 order-1 rounded-2xl border border-[var(--border-hi)] bg-[var(--surface)]/95 p-3 shadow-sm backdrop-blur-md @[620px]:top-4 @[620px]:order-2 @[620px]:p-4"
          >
            <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-[var(--border)] pb-2">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
                <span className="font-mono text-[10px] font-semibold tracking-wider text-[var(--fg)]">
                  {activeChapter.index} · {activeChapter.label.toUpperCase()}
                </span>
              </div>
              <span className="font-mono text-[10px] tabular-nums text-[var(--muted)]">
                {activeChapter.metricLabel}:{" "}
                <strong className="text-[var(--fg)]">
                  {activeChapter.metricValue}
                </strong>
              </span>
            </div>

            <div className="min-h-[158px] @[620px]:min-h-[214px]">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeChapter.id}
                  initial={reduced ? { opacity: 1 } : { opacity: 0, y: 10, scale: 0.985 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduced ? { opacity: 1 } : { opacity: 0, y: -8, scale: 0.985 }}
                  transition={fluid}
                  className="h-full"
                >
                  {activeChapter.id === "capture" && (
                    <CaptureDiagram disabled={disabled} reduced={reduced} />
                  )}
                  {activeChapter.id === "orchestrate" && (
                    <OrchestrateDiagram disabled={disabled} />
                  )}
                  {activeChapter.id === "verify" && (
                    <VerifyDiagram disabled={disabled} reduced={reduced} />
                  )}
                  {activeChapter.id === "ship" && (
                    <ShipDiagram disabled={disabled} />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>
          </aside>

          {/* Left Narrative Column with Live Vertical Scroll-Progress Rail */}
          <div className="order-2 flex gap-3 pb-16 @[620px]:order-1 @[620px]:gap-4 @[620px]:pb-24">
            {/* Vertical Scroll Progress Rail */}
            <div
              aria-hidden="true"
              className="relative flex w-4 shrink-0 flex-col items-center pt-2"
            >
              <div className="relative h-full w-[2px] overflow-hidden rounded-full bg-[var(--surface-3)]">
                <div
                  ref={railFillRef}
                  className="h-full w-full origin-top rounded-full bg-[var(--accent)] transition-transform duration-75"
                  style={{ transform: "scaleY(0.12)" }}
                />
              </div>
            </div>

            {/* 4 Scrollable Product Chapters */}
            <div className="flex min-w-0 flex-1 flex-col gap-3 @[620px]:gap-5">
              {safeChapters.map((chapter, idx) => {
                const isActive = chapter.id === currentId;
                return (
                  <article
                    key={chapter.id}
                    ref={(el) => {
                      chapterRefs.current[chapter.id] = el;
                    }}
                    onClick={() => jumpToChapter(chapter.id)}
                    className={`group cursor-pointer rounded-2xl border p-3.5 transition-colors @[620px]:min-h-[156px] @[620px]:p-4 ${
                      isActive
                        ? "border-[var(--accent)]/55 bg-[var(--surface)] shadow-xs"
                        : "border-[var(--border)] bg-[var(--surface)]/55 hover:border-[var(--border-hi)]"
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex h-5 w-5 items-center justify-center rounded-full font-mono text-[9.5px] font-bold transition-colors ${
                            isActive
                              ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                              : idx < activeIdx
                                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                                : "bg-[var(--surface-3)] text-[var(--muted)]"
                          }`}
                        >
                          {chapter.index}
                        </span>
                        <span className="font-mono text-[10.5px] font-semibold uppercase tracking-wider text-[var(--fg-2)]">
                          {chapter.label}
                        </span>
                      </div>

                      <span className="font-mono text-[10px] tabular-nums text-[var(--muted)]">
                        {chapter.metricValue}
                      </span>
                    </div>

                    <h4 className="text-[14px] font-semibold tracking-tight text-[var(--fg)] @[620px]:text-[15.5px]">
                      {chapter.title}
                    </h4>

                    <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--muted)] @[620px]:text-[12.5px]">
                      {chapter.summary}
                    </p>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {chapter.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 font-mono text-[9.5px] text-[var(--fg-2)]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Subtle Scroll Progress Footer */}
      <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-1.5 text-[10px] text-[var(--muted)] @[580px]:px-4">
        <span>Scroll narrative or use chapter pills / arrow keys</span>
        <span className="font-mono tabular-nums">
          Scroll{" "}
          <span ref={progressTextRef} className="font-semibold text-[var(--fg-2)]">
            0%
          </span>
        </span>
      </footer>
    </ProShell>
  );
}

export default ProScrollStoryStage;
