"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  Check,
  Gauge,
  Loader2,
  Minus,
  Plus,
  Rocket,
  RotateCcw,
  Shield,
  Sparkles,
  Zap,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useProMotion,
} from "./_shared/motion";

export type SpotlightBentoCellId =
  | "guardrails"
  | "latency"
  | "throughput"
  | "deploy";

export interface ProSpotlightBentoEngineProps {
  title?: string;
  subtitle?: string;
  initialQueueDepth?: number;
  onDeployComplete?: (version: string) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

interface LatencySample {
  pop: string;
  region: string;
  ms: number;
}

const LATENCY_SAMPLES: LatencySample[] = [
  { pop: "SFO", region: "US-West", ms: 12 },
  { pop: "LAX", region: "US-West", ms: 16 },
  { pop: "DFW", region: "US-Central", ms: 21 },
  { pop: "IAD", region: "US-East", ms: 14 },
  { pop: "EWR", region: "US-East", ms: 15 },
  { pop: "LHR", region: "EU-West", ms: 19 },
  { pop: "CDG", region: "EU-West", ms: 23 },
  { pop: "FRA", region: "EU-Central", ms: 18 },
  { pop: "ARN", region: "EU-North", ms: 27 },
  { pop: "BOM", region: "AP-South", ms: 34 },
  { pop: "SIN", region: "AP-SE", ms: 29 },
  { pop: "NRT", region: "AP-East", ms: 22 },
];

interface GuardrailToggle {
  id: string;
  label: string;
  meta: string;
}

const GUARDRAIL_TOGGLES: GuardrailToggle[] = [
  { id: "zero-downtime", label: "Zero-Downtime Swap", meta: "Atomic" },
  { id: "strict-csp", label: "Strict Nonce CSP", meta: "SHA-256" },
  { id: "auto-canary", label: "Auto-Canary Halt", meta: "< 0.2% err" },
];

type DeployPhase = "idle" | "building" | "verifying" | "live";

const DEPLOY_SHAS = ["a8f31c", "4c92e0", "d17b5a", "9e04f2", "7b61c8"];

interface SpecularCardProps {
  cellRef: (el: HTMLDivElement | null) => void;
  spanClass: string;
  eyebrow: string;
  badge: string;
  icon: ReactNode;
  children: ReactNode;
}

function SpecularCard({
  cellRef,
  spanClass,
  eyebrow,
  badge,
  icon,
  children,
}: SpecularCardProps) {
  return (
    <div
      ref={cellRef}
      className={`group relative rounded-2xl p-[1px] ${spanClass}`}
      style={{
        background: "var(--border)",
      }}
    >
      {/* Synchronized Specular Hairline Border Layer (driven by parent pointer --cx/--cy) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-200"
        style={{
          opacity: "var(--b-active, 0)",
          background:
            "radial-gradient(240px circle at var(--cx, -400px) var(--cy, -400px), color-mix(in srgb, var(--accent) 92%, var(--fg) 8%), color-mix(in srgb, var(--fg) 26%, transparent) 46%, transparent 74%)",
        }}
      />

      {/* Inner Architectural Surface + Subtle Specular Glint */}
      <div className="relative flex h-full flex-col justify-between overflow-hidden rounded-[15px] bg-[var(--surface)] p-3 @[560px]:p-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            opacity: "var(--b-active, 0)",
            background:
              "radial-gradient(210px circle at var(--cx, -400px) var(--cy, -400px), color-mix(in srgb, var(--accent) 11%, transparent), transparent 68%)",
          }}
        />

        {/* Cell Header */}
        <div className="relative z-10 mb-2.5 flex items-center justify-between gap-2">
          <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] font-semibold tracking-tight text-[var(--fg)]">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface-2)] text-[var(--accent)]">
              {icon}
            </span>
            <span className="truncate">{eyebrow}</span>
          </span>
          <span className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 font-mono text-[9.5px] font-medium tabular-nums text-[var(--muted)]">
            {badge}
          </span>
        </div>

        <div className="relative z-10 flex flex-1 flex-col justify-end">
          {children}
        </div>
      </div>
    </div>
  );
}

export function ProSpotlightBentoEngine({
  title = "Specular Bento Engine",
  subtitle = "Single-container zero-re-render pointer light illuminating shared hairline borders.",
  initialQueueDepth = 24,
  onDeployComplete,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProSpotlightBentoEngineProps) {
  const { spring, snappy, reduced } = useProMotion();

  // ONE parent container ref + 4 cell refs updated imperatively with ZERO React re-renders
  const gridRef = useRef<HTMLDivElement | null>(null);
  const cellRefs = useRef<Array<HTMLDivElement | null>>([null, null, null, null]);
  const coordsLabelRef = useRef<HTMLSpanElement | null>(null);

  // Widget 1: Live Toggle Switch Cluster
  const [guardrails, setGuardrails] = useState<Record<string, boolean>>({
    "zero-downtime": true,
    "strict-csp": true,
    "auto-canary": false,
  });

  // Widget 2: Clickable Latency Spark Bar
  const [selectedPopIdx, setSelectedPopIdx] = useState(3); // IAD 14ms

  // Widget 3: Spring Badge Counter
  const [queueCount, setQueueCount] = useState(
    Math.max(0, Math.min(99, initialQueueDepth)),
  );
  const [countDirection, setCountDirection] = useState<1 | -1>(1);

  // Widget 4: Mini Deploy Trigger
  const [deployPhase, setDeployPhase] = useState<DeployPhase>("idle");
  const [releaseMinor, setReleaseMinor] = useState(8);
  const deployTimersRef = useRef<number[]>([]);

  const clearDeployTimers = useCallback(() => {
    for (let i = 0; i < deployTimersRef.current.length; i++) {
      window.clearTimeout(deployTimersRef.current[i]);
    }
    deployTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearDeployTimers();
  }, [clearDeployTimers]);

  const handleGridPointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (disabled) return;
      const grid = gridRef.current;
      if (!grid) return;
      const rect = grid.getBoundingClientRect();
      const bx = e.clientX - rect.left;
      const by = e.clientY - rect.top;

      grid.style.setProperty("--bx", `${bx.toFixed(1)}px`);
      grid.style.setProperty("--by", `${by.toFixed(1)}px`);
      grid.style.setProperty("--b-active", "1");

      for (let i = 0; i < cellRefs.current.length; i++) {
        const cell = cellRefs.current[i];
        if (!cell) continue;
        const cx = bx - cell.offsetLeft;
        const cy = by - cell.offsetTop;
        cell.style.setProperty("--cx", `${cx.toFixed(1)}px`);
        cell.style.setProperty("--cy", `${cy.toFixed(1)}px`);
      }

      if (coordsLabelRef.current) {
        coordsLabelRef.current.textContent = `--bx:${Math.round(bx)} --by:${Math.round(by)}`;
      }
    },
    [disabled],
  );

  const handleGridPointerLeave = useCallback(() => {
    const grid = gridRef.current;
    if (!grid) return;
    grid.style.setProperty("--b-active", "0");
    if (coordsLabelRef.current) {
      coordsLabelRef.current.textContent = "Specular idle";
    }
  }, []);

  const adjustQueue = useCallback(
    (delta: number) => {
      if (disabled) return;
      setCountDirection(delta >= 0 ? 1 : -1);
      setQueueCount((prev) => Math.max(0, Math.min(99, prev + delta)));
    },
    [disabled],
  );

  const handleLatencyKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (disabled) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        setSelectedPopIdx((i) => (i + 1) % LATENCY_SAMPLES.length);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setSelectedPopIdx(
          (i) => (i - 1 + LATENCY_SAMPLES.length) % LATENCY_SAMPLES.length,
        );
      }
    },
    [disabled],
  );

  const triggerDeploy = useCallback(() => {
    if (disabled) return;
    if (deployPhase === "building" || deployPhase === "verifying") return;
    clearDeployTimers();

    if (deployPhase === "live") {
      setDeployPhase("idle");
      return;
    }

    if (reduced) {
      const nextMinor = releaseMinor + 1;
      setReleaseMinor(nextMinor);
      setDeployPhase("live");
      onDeployComplete?.(`v4.${nextMinor}.0`);
      return;
    }

    setDeployPhase("building");
    const t1 = window.setTimeout(() => {
      setDeployPhase("verifying");
    }, 620);
    const t2 = window.setTimeout(() => {
      const nextMinor = releaseMinor + 1;
      setReleaseMinor(nextMinor);
      setDeployPhase("live");
      onDeployComplete?.(`v4.${nextMinor}.0`);
    }, 1280);
    deployTimersRef.current = [t1, t2];
  }, [clearDeployTimers, deployPhase, disabled, onDeployComplete, reduced, releaseMinor]);

  const activeGuardrailCount = Object.values(guardrails).filter(Boolean).length;
  const activeSample = LATENCY_SAMPLES[selectedPopIdx] ?? LATENCY_SAMPLES[0];
  const queueTier =
    queueCount >= 65 ? "Turbo" : queueCount >= 30 ? "Elevated" : "Nominal";
  const currentSha = DEPLOY_SHAS[releaseMinor % DEPLOY_SHAS.length];

  if (state !== "ready") {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Calibrating specular bento surface…"
              : state === "error"
                ? "Bento widget telemetry failed"
                : "No bento widgets configured"
          }
          detail={
            state === "error"
              ? "Live telemetry widgets could not connect to edge workers."
              : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  return (
    <ProShell
      className={`@container flex h-full min-h-[300px] max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      {/* Header Bar */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/75 px-3 py-2 @[520px]:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--accent-soft)] text-[var(--accent)]">
            <Sparkles size={12} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
              {title}
            </h3>
            <p className="truncate text-[10px] text-[var(--muted)]">
              {subtitle}
            </p>
          </div>
        </div>

        <span
          ref={coordsLabelRef}
          className="hidden rounded-full border border-[var(--border)] bg-[var(--surface)] px-2.5 py-0.5 font-mono text-[9.5px] tabular-nums text-[var(--muted)] @[420px]:inline-block"
        >
          Specular idle
        </span>
      </header>

      {/* Architectural 4-Cell Specular Bento Grid */}
      <div className="min-h-0 flex-1 overflow-y-auto bg-[var(--canvas)]/55 p-2.5 @[560px]:p-4">
        <div
          ref={gridRef}
          onPointerMove={handleGridPointerMove}
          onPointerLeave={handleGridPointerLeave}
          className="relative grid grid-cols-1 gap-2.5 @[330px]:grid-cols-2 @[640px]:grid-cols-12 @[640px]:gap-3"
        >
          {/* Ambient Parent Spotlight Floor */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-2 rounded-3xl transition-opacity duration-300"
            style={{
              opacity: "calc(var(--b-active, 0) * 0.45)",
              background:
                "radial-gradient(280px circle at var(--bx, -400px) var(--by, -400px), var(--accent-soft), transparent 70%)",
            }}
          />

          {/* Cell 1: Live Toggle Switch Cluster (7 cols wide) */}
          <SpecularCard
            cellRef={(el) => {
              cellRefs.current[0] = el;
            }}
            spanClass="@[640px]:col-span-7"
            eyebrow="Edge Guardrails"
            badge={`${activeGuardrailCount}/3 active`}
            icon={<Shield size={11} aria-hidden="true" />}
          >
            <div className="space-y-1.5">
              {GUARDRAIL_TOGGLES.map((item) => {
                const on = guardrails[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="switch"
                    aria-checked={on}
                    disabled={disabled}
                    onClick={() =>
                      setGuardrails((prev) => ({
                        ...prev,
                        [item.id]: !prev[item.id],
                      }))
                    }
                    className="flex w-full items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/70 px-2.5 py-1.5 text-left transition hover:border-[var(--border-hi)] disabled:cursor-not-allowed"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[11px] font-medium text-[var(--fg)]">
                        {item.label}
                      </div>
                      <div className="font-mono text-[9px] text-[var(--muted)]">
                        {item.meta}
                      </div>
                    </div>

                    <span
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                        on ? "bg-[var(--accent)]" : "bg-[var(--surface-3)]"
                      }`}
                    >
                      <motion.span
                        layout
                        transition={spring}
                        className={`h-4 w-4 rounded-full bg-white shadow-xs ${
                          on ? "ml-auto" : "mr-auto"
                        }`}
                      />
                    </span>
                  </button>
                );
              })}
            </div>
          </SpecularCard>

          {/* Cell 2: Clickable Latency Spark Bar (5 cols wide) */}
          <SpecularCard
            cellRef={(el) => {
              cellRefs.current[1] = el;
            }}
            spanClass="@[640px]:col-span-5"
            eyebrow="Global P95 Profiler"
            badge={`${activeSample.ms}ms · ${activeSample.pop}`}
            icon={<Activity size={11} aria-hidden="true" />}
          >
            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between">
                <span className="font-mono text-[22px] font-semibold leading-none tracking-tight tabular-nums text-[var(--fg)]">
                  {activeSample.ms}
                  <span className="ml-0.5 text-[11px] font-medium text-[var(--muted)]">
                    ms
                  </span>
                </span>
                <span className="text-[10px] text-[var(--muted)]">
                  {activeSample.region}
                </span>
              </div>

              <div
                role="radiogroup"
                aria-label="Select edge region latency bar"
                onKeyDown={handleLatencyKeyDown}
                className="flex h-16 items-end gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 px-2 pb-1.5 pt-2"
              >
                {LATENCY_SAMPLES.map((sample, idx) => {
                  const selected = idx === selectedPopIdx;
                  const heightPct = Math.round((sample.ms / 38) * 100);
                  return (
                    <button
                      key={sample.pop}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      aria-label={`${sample.pop} ${sample.ms} milliseconds`}
                      disabled={disabled}
                      onClick={() => setSelectedPopIdx(idx)}
                      onMouseEnter={() => {
                        if (!disabled) setSelectedPopIdx(idx);
                      }}
                      className="group/bar flex h-full flex-1 flex-col items-center justify-end focus-visible:outline-none disabled:cursor-not-allowed"
                    >
                      <motion.span
                        animate={{
                          height: `${heightPct}%`,
                          opacity: selected ? 1 : 0.45,
                        }}
                        transition={snappy}
                        className={`w-full rounded-t-[3px] transition-colors ${
                          selected
                            ? "bg-[var(--accent)]"
                            : "bg-[var(--fg-2)] group-hover/bar:bg-[var(--fg)]"
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between font-mono text-[9.5px] text-[var(--muted)]">
                <span>SFO</span>
                <span>Click or scrub POPs</span>
                <span>NRT</span>
              </div>
            </div>
          </SpecularCard>

          {/* Cell 3: Spring Badge Counter (5 cols wide) */}
          <SpecularCard
            cellRef={(el) => {
              cellRefs.current[2] = el;
            }}
            spanClass="@[640px]:col-span-5"
            eyebrow="Queue Workers"
            badge={queueTier}
            icon={<Gauge size={11} aria-hidden="true" />}
          >
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="relative flex h-10 min-w-[54px] items-center overflow-hidden">
                  <AnimatePresence mode="popLayout" initial={false}>
                    <motion.span
                      key={queueCount}
                      initial={
                        reduced
                          ? { opacity: 1 }
                          : { opacity: 0, y: countDirection * 12, scale: 0.88 }
                      }
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={
                        reduced
                          ? { opacity: 0 }
                          : { opacity: 0, y: countDirection * -12, scale: 0.88 }
                      }
                      transition={spring}
                      className="font-mono text-[28px] font-semibold leading-none tracking-tight tabular-nums text-[var(--fg)]"
                    >
                      {queueCount}
                    </motion.span>
                  </AnimatePresence>
                </div>

                <div className="flex items-center gap-1">
                  <motion.button
                    type="button"
                    disabled={disabled || queueCount <= 0}
                    aria-label="Decrease worker count"
                    whileTap={disabled ? undefined : { scale: 0.92 }}
                    transition={snappy}
                    onClick={() => adjustQueue(-1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg)] transition hover:border-[var(--border-hi)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Minus size={12} aria-hidden="true" />
                  </motion.button>
                  <motion.button
                    type="button"
                    disabled={disabled || queueCount >= 99}
                    aria-label="Increase worker count"
                    whileTap={disabled ? undefined : { scale: 0.92 }}
                    transition={snappy}
                    onClick={() => adjustQueue(1)}
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg)] transition hover:border-[var(--border-hi)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Plus size={12} aria-hidden="true" />
                  </motion.button>
                  <motion.button
                    type="button"
                    disabled={disabled || queueCount >= 99}
                    aria-label="Add 10 burst workers"
                    whileTap={disabled ? undefined : { scale: 0.92 }}
                    transition={snappy}
                    onClick={() => adjustQueue(10)}
                    className="inline-flex h-7 items-center gap-0.5 rounded-lg border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2 font-mono text-[10px] font-semibold text-[var(--accent)] transition hover:bg-[var(--accent)] hover:text-[var(--accent-fg)] disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <Zap size={10} aria-hidden="true" />
                    +10
                  </motion.button>
                </div>
              </div>

              {/* 8-Segment Capacity Meter */}
              <div
                aria-label={`Worker capacity ${queueCount} of 99`}
                className="grid grid-cols-8 gap-1"
              >
                {Array.from({ length: 8 }).map((_, idx) => {
                  const threshold = ((idx + 1) / 8) * 99;
                  const lit = queueCount >= threshold - 9;
                  return (
                    <span
                      key={idx}
                      className={`h-1.5 rounded-full transition-colors duration-200 ${
                        lit ? "bg-[var(--accent)]" : "bg-[var(--surface-3)]"
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </SpecularCard>

          {/* Cell 4: Mini Deploy Trigger (7 cols wide) */}
          <SpecularCard
            cellRef={(el) => {
              cellRefs.current[3] = el;
            }}
            spanClass="@[640px]:col-span-7"
            eyebrow="Atomic Release"
            badge={`v4.${releaseMinor}.0 · ${currentSha}`}
            icon={<Rocket size={11} aria-hidden="true" />}
          >
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/70 p-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        deployPhase === "live"
                          ? "bg-emerald-500"
                          : deployPhase === "idle"
                            ? "bg-[var(--muted)]"
                            : "animate-pulse bg-[var(--accent)]"
                      }`}
                    />
                    <span className="text-[11.5px] font-semibold text-[var(--fg)]">
                      {deployPhase === "idle" && "Production Ready"}
                      {deployPhase === "building" && "Compiling Edge Bundle…"}
                      {deployPhase === "verifying" && "Verifying SHA & Health…"}
                      {deployPhase === "live" && `Live on 34 Edge POPs`}
                    </span>
                  </div>
                  <p className="mt-0.5 font-mono text-[9.5px] text-[var(--muted)]">
                    {deployPhase === "live"
                      ? `Promoted v4.${releaseMinor}.0 · 0ms downtime`
                      : `Target main@${currentSha} · Next v4.${releaseMinor + 1}.0`}
                  </p>
                </div>

                <motion.button
                  type="button"
                  disabled={
                    disabled ||
                    deployPhase === "building" ||
                    deployPhase === "verifying"
                  }
                  whileHover={disabled ? undefined : { y: -1 }}
                  whileTap={disabled ? undefined : { scale: 0.96 }}
                  transition={snappy}
                  onClick={triggerDeploy}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11px] font-semibold transition disabled:cursor-not-allowed ${
                    deployPhase === "live"
                      ? "border border-[var(--border-hi)] bg-[var(--surface)] text-[var(--fg)] hover:border-[var(--accent)]"
                      : "bg-[var(--accent)] text-[var(--accent-fg)] hover:brightness-110"
                  }`}
                >
                  {deployPhase === "building" || deployPhase === "verifying" ? (
                    <>
                      <Loader2
                        size={12}
                        aria-hidden="true"
                        className="animate-spin"
                      />
                      <span>
                        {deployPhase === "building" ? "Building" : "Verifying"}
                      </span>
                    </>
                  ) : deployPhase === "live" ? (
                    <>
                      <RotateCcw size={11} aria-hidden="true" />
                      <span>Ship Next</span>
                    </>
                  ) : (
                    <>
                      <Rocket size={11} aria-hidden="true" />
                      <span>Deploy v4.{releaseMinor + 1}</span>
                    </>
                  )}
                </motion.button>
              </div>

              {/* Micro Pipeline Progress Track */}
              <div className="flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-3)]">
                  <motion.div
                    animate={{
                      width:
                        deployPhase === "idle"
                          ? "0%"
                          : deployPhase === "building"
                            ? "48%"
                            : deployPhase === "verifying"
                              ? "82%"
                              : "100%",
                    }}
                    transition={spring}
                    className={`h-full rounded-full ${
                      deployPhase === "live"
                        ? "bg-emerald-500"
                        : "bg-[var(--accent)]"
                    }`}
                  />
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-[9.5px] text-[var(--muted)]">
                  {deployPhase === "live" && (
                    <Check size={10} className="text-emerald-500" aria-hidden="true" />
                  )}
                  {deployPhase === "idle"
                    ? "0%"
                    : deployPhase === "building"
                      ? "48%"
                      : deployPhase === "verifying"
                        ? "82%"
                        : "100%"}
                </span>
              </div>
            </div>
          </SpecularCard>
        </div>
      </div>
    </ProShell>
  );
}

export default ProSpotlightBentoEngine;
