"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  PauseCircle,
  Radio,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type SandboxPresetId = "spring-cta" | "telemetry-pill" | "status-badge";
export type SandboxTone = "accent" | "surface" | "elevated" | "emerald" | "amber";
export type SandboxRadius = "sm" | "md" | "lg" | "full";
export type SandboxBadgeState = "live" | "beta" | "degraded" | "paused";

export interface SandboxComponentConfig {
  label: string;
  tone: SandboxTone;
  radius: SandboxRadius;
  stiffness: number;
  badgeState: SandboxBadgeState;
}

export interface SandboxPreset {
  id: SandboxPresetId;
  name: string;
  componentName: string;
  description: string;
  defaultConfig: SandboxComponentConfig;
}

export interface SandboxLogEntry {
  id: string;
  time: string;
  channel: "click" | "config" | "preset" | "system";
  message: string;
}

export interface ProLiveCodeSandboxProps {
  title?: string;
  presetId?: SandboxPresetId;
  defaultPresetId?: SandboxPresetId;
  onPresetChange?: (presetId: SandboxPresetId) => void;
  onConfigChange?: (
    config: SandboxComponentConfig,
    presetId: SandboxPresetId,
  ) => void;
  onConsoleEvent?: (entry: SandboxLogEntry) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

export const SANDBOX_PRESETS: SandboxPreset[] = [
  {
    id: "spring-cta",
    name: "Spring CTA",
    componentName: "SpringCtaButton",
    description: "Tactile spring CTA button with configurable physics & badge state.",
    defaultConfig: {
      label: "Deploy to Edge",
      tone: "accent",
      radius: "full",
      stiffness: 420,
      badgeState: "live",
    },
  },
  {
    id: "telemetry-pill",
    name: "Telemetry Pill",
    componentName: "TelemetryStatusPill",
    description: "Interactive latency & stream telemetry chip with click-to-ping.",
    defaultConfig: {
      label: "us-east · 14ms P99",
      tone: "surface",
      radius: "full",
      stiffness: 340,
      badgeState: "live",
    },
  },
  {
    id: "status-badge",
    name: "Status Badge",
    componentName: "ReleaseStatusBadge",
    description: "Verified deployment status badge with interactive health check.",
    defaultConfig: {
      label: "Build v4.12 Verified",
      tone: "emerald",
      radius: "md",
      stiffness: 480,
      badgeState: "beta",
    },
  },
];

const VALID_TONES: readonly SandboxTone[] = [
  "accent",
  "surface",
  "elevated",
  "emerald",
  "amber",
];
const VALID_RADII: readonly SandboxRadius[] = ["sm", "md", "lg", "full"];
const VALID_BADGE_STATES: readonly SandboxBadgeState[] = [
  "live",
  "beta",
  "degraded",
  "paused",
];

function serializeConfig(config: SandboxComponentConfig): string {
  return JSON.stringify(config, null, 2);
}

function buildJsxSnippet(
  preset: SandboxPreset,
  config: SandboxComponentConfig,
): string {
  return `<${preset.componentName}
  label=${JSON.stringify(config.label)}
  tone=${JSON.stringify(config.tone)}
  radius=${JSON.stringify(config.radius)}
  stiffness={${config.stiffness}}
  badgeState=${JSON.stringify(config.badgeState)}
/>`;
}

interface ParseResult {
  ok: boolean;
  config: SandboxComponentConfig;
  error: string | null;
}

/**
 * Pure, safe config parser supporting strict JSON and relaxed key:value pairs.
 * Never uses eval, Function, or dynamic code execution.
 */
function parseSandboxConfig(
  source: string,
  fallback: SandboxComponentConfig,
): ParseResult {
  const trimmed = source.trim();
  if (!trimmed) {
    return { ok: false, config: fallback, error: "Config cannot be empty." };
  }

  let rawRecord: Record<string, unknown> | null = null;

  // Attempt 1: strict JSON parse
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (parsed !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
      rawRecord = parsed as Record<string, unknown>;
    } else {
      return {
        ok: false,
        config: fallback,
        error: "Expected a JSON object of component props.",
      };
    }
  } catch {
    // Attempt 2: safe deterministic line-by-line key: value parser
    const candidate: Record<string, unknown> = {};
    const lines = trimmed
      .replace(/^\{/, "")
      .replace(/\}$/, "")
      .split(/\r?\n/);

    let parsedCount = 0;
    for (const rawLine of lines) {
      const line = rawLine.trim().replace(/,$/, "");
      if (!line || line.startsWith("//")) continue;
      const sepIdx = line.indexOf(":");
      if (sepIdx <= 0) {
        return {
          ok: false,
          config: fallback,
          error: `Syntax error near "${line.slice(0, 26)}"`,
        };
      }
      const key = line
        .slice(0, sepIdx)
        .trim()
        .replace(/^["']|["']$/g, "");
      const valStr = line.slice(sepIdx + 1).trim();
      if (!key || !valStr) {
        return {
          ok: false,
          config: fallback,
          error: `Incomplete property "${key || "?"}"`,
        };
      }
      if (/^-?\d+(\.\d+)?$/.test(valStr)) {
        candidate[key] = Number(valStr);
      } else {
        candidate[key] = valStr.replace(/^["']|["']$/g, "");
      }
      parsedCount++;
    }

    if (parsedCount === 0) {
      return {
        ok: false,
        config: fallback,
        error: "Unable to parse props. Use valid JSON or key: value lines.",
      };
    }
    rawRecord = candidate;
  }

  const next: SandboxComponentConfig = { ...fallback };

  if (typeof rawRecord.label === "string") {
    const cleaned = rawRecord.label.trim().slice(0, 42);
    if (cleaned.length > 0) next.label = cleaned;
  }

  if (typeof rawRecord.tone === "string") {
    const t = rawRecord.tone.trim().toLowerCase() as SandboxTone;
    if (VALID_TONES.includes(t)) {
      next.tone = t;
    } else {
      return {
        ok: false,
        config: fallback,
        error: `tone must be one of: ${VALID_TONES.join(", ")}`,
      };
    }
  }

  if (typeof rawRecord.radius === "string") {
    const r = rawRecord.radius.trim().toLowerCase() as SandboxRadius;
    if (VALID_RADII.includes(r)) {
      next.radius = r;
    } else {
      return {
        ok: false,
        config: fallback,
        error: `radius must be one of: ${VALID_RADII.join(", ")}`,
      };
    }
  }

  if (rawRecord.stiffness !== undefined) {
    const num = Number(rawRecord.stiffness);
    if (!Number.isFinite(num) || num < 100 || num > 850) {
      return {
        ok: false,
        config: fallback,
        error: "stiffness must be a number between 100 and 850.",
      };
    }
    next.stiffness = Math.round(num);
  }

  if (typeof rawRecord.badgeState === "string") {
    const bs = rawRecord.badgeState.trim().toLowerCase() as SandboxBadgeState;
    if (VALID_BADGE_STATES.includes(bs)) {
      next.badgeState = bs;
    } else {
      return {
        ok: false,
        config: fallback,
        error: `badgeState must be one of: ${VALID_BADGE_STATES.join(", ")}`,
      };
    }
  }

  return { ok: true, config: next, error: null };
}

const RADIUS_CLASS: Record<SandboxRadius, string> = {
  sm: "rounded-md",
  md: "rounded-xl",
  lg: "rounded-2xl",
  full: "rounded-full",
};

const TONE_CLASSES: Record<SandboxTone, string> = {
  accent:
    "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)] shadow-[0_10px_28px_-10px_var(--accent)]",
  surface:
    "border-[var(--border-hi)] bg-[var(--surface)] text-[var(--fg)] shadow-sm",
  elevated:
    "border-[var(--border-hi)] bg-[var(--surface-3)] text-[var(--fg)] shadow-md",
  emerald:
    "border-emerald-500/45 bg-emerald-500/14 text-[var(--fg)] shadow-xs",
  amber: "border-amber-500/45 bg-amber-500/14 text-[var(--fg)] shadow-xs",
};

const BADGE_STATE_META: Record<
  SandboxBadgeState,
  { label: string; dotClass: string }
> = {
  live: { label: "LIVE", dotClass: "bg-emerald-500" },
  beta: { label: "BETA", dotClass: "bg-[var(--accent)]" },
  degraded: { label: "DEGRADED", dotClass: "bg-amber-500" },
  paused: { label: "PAUSED", dotClass: "bg-[var(--muted)]" },
};

const INITIAL_LOGS: SandboxLogEntry[] = [
  {
    id: "log-init-1",
    time: "00.00s",
    channel: "system",
    message: "Sandbox mounted · Spring CTA preset active",
  },
  {
    id: "log-init-2",
    time: "00.01s",
    channel: "config",
    message: "Props validated (stiffness: 420, radius: full)",
  },
];

export function ProLiveCodeSandbox({
  title = "Live Component Workbench",
  presetId,
  defaultPresetId = "spring-cta",
  onPresetChange,
  onConfigChange,
  onConsoleEvent,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProLiveCodeSandboxProps) {
  const uid = useId();
  const { spring, reduced } = useProMotion();

  const [activePresetId, setActivePresetId] = useControllable<SandboxPresetId>(
    presetId,
    defaultPresetId,
    onPresetChange,
  );

  const activePreset = useMemo(
    () =>
      SANDBOX_PRESETS.find((p) => p.id === activePresetId) ??
      SANDBOX_PRESETS[0],
    [activePresetId],
  );

  const [draftCodeByPreset, setDraftCodeByPreset] = useState<
    Record<SandboxPresetId, string>
  >(() => ({
    "spring-cta": serializeConfig(SANDBOX_PRESETS[0].defaultConfig),
    "telemetry-pill": serializeConfig(SANDBOX_PRESETS[1].defaultConfig),
    "status-badge": serializeConfig(SANDBOX_PRESETS[2].defaultConfig),
  }));

  const [lastValidByPreset, setLastValidByPreset] = useState<
    Record<SandboxPresetId, SandboxComponentConfig>
  >(() => ({
    "spring-cta": SANDBOX_PRESETS[0].defaultConfig,
    "telemetry-pill": SANDBOX_PRESETS[1].defaultConfig,
    "status-badge": SANDBOX_PRESETS[2].defaultConfig,
  }));

  const [logs, setLogs] = useState<SandboxLogEntry[]>(INITIAL_LOGS);
  const [clickCount, setClickCount] = useState(0);
  const [pingMs, setPingMs] = useState(14);
  const [copied, setCopied] = useState(false);

  const startPerfRef = useRef<number | null>(null);
  const logSeqRef = useRef<number>(3);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const codeText = draftCodeByPreset[activePreset.id];
  const fallbackConfig = lastValidByPreset[activePreset.id];

  const parseResult = useMemo(
    () => parseSandboxConfig(codeText, fallbackConfig),
    [codeText, fallbackConfig],
  );

  const liveConfig = parseResult.config;

  const pushLog = useCallback(
    (channel: SandboxLogEntry["channel"], message: string) => {
      if (startPerfRef.current === null && typeof performance !== "undefined") {
        startPerfRef.current = performance.now();
      }
      const elapsedSec =
        startPerfRef.current !== null && typeof performance !== "undefined"
          ? Math.max(0, (performance.now() - startPerfRef.current) / 1000)
          : logSeqRef.current * 0.4;
      const entry: SandboxLogEntry = {
        id: `log-${logSeqRef.current++}`,
        time: `${elapsedSec.toFixed(2).padStart(5, "0")}s`,
        channel,
        message,
      };
      setLogs((prev) => [entry, ...prev].slice(0, 24));
      onConsoleEvent?.(entry);
    },
    [onConsoleEvent],
  );

  const handleSelectPreset = useCallback(
    (nextId: SandboxPresetId) => {
      if (disabled || nextId === activePresetId) return;
      setActivePresetId(nextId);
      const target =
        SANDBOX_PRESETS.find((p) => p.id === nextId) ?? SANDBOX_PRESETS[0];
      pushLog("preset", `Switched preset -> ${target.name} (${target.componentName})`);
    },
    [activePresetId, disabled, pushLog, setActivePresetId],
  );

  const handleCodeEdit = useCallback(
    (nextText: string) => {
      if (disabled) return;
      const currentId = activePreset.id;
      setDraftCodeByPreset((prev) => ({ ...prev, [currentId]: nextText }));
      const nextParsed = parseSandboxConfig(
        nextText,
        lastValidByPreset[currentId],
      );
      if (nextParsed.ok) {
        setLastValidByPreset((prev) => ({
          ...prev,
          [currentId]: nextParsed.config,
        }));
        onConfigChange?.(nextParsed.config, currentId);
      }
    },
    [activePreset.id, disabled, lastValidByPreset, onConfigChange],
  );

  const applyQuickProp = useCallback(
    (patch: Partial<SandboxComponentConfig>, note: string) => {
      if (disabled) return;
      const currentId = activePreset.id;
      const merged: SandboxComponentConfig = { ...liveConfig, ...patch };
      const serialized = serializeConfig(merged);
      setDraftCodeByPreset((prev) => ({ ...prev, [currentId]: serialized }));
      setLastValidByPreset((prev) => ({ ...prev, [currentId]: merged }));
      onConfigChange?.(merged, currentId);
      pushLog("config", note);
    },
    [activePreset.id, disabled, liveConfig, onConfigChange, pushLog],
  );

  const handleReset = useCallback(() => {
    if (disabled) return;
    const currentId = activePreset.id;
    const defaults = activePreset.defaultConfig;
    setDraftCodeByPreset((prev) => ({
      ...prev,
      [currentId]: serializeConfig(defaults),
    }));
    setLastValidByPreset((prev) => ({ ...prev, [currentId]: defaults }));
    setClickCount(0);
    setPingMs(14);
    onConfigChange?.(defaults, currentId);
    pushLog("system", `Reset ${activePreset.name} props to defaults`);
  }, [activePreset, disabled, onConfigChange, pushLog]);

  const handleCopyCode = useCallback(async () => {
    if (disabled) return;
    const snippet = buildJsxSnippet(activePreset, liveConfig);
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(snippet);
      }
    } catch {
      // Clipboard API may be unavailable in restricted sandboxes
    }
    setCopied(true);
    pushLog("system", `Copied <${activePreset.componentName} /> JSX snippet`);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => setCopied(false), 1800);
  }, [activePreset, disabled, liveConfig, pushLog]);

  const handlePreviewInteraction = useCallback(() => {
    if (disabled) return;
    const nextClicks = clickCount + 1;
    setClickCount(nextClicks);

    if (activePreset.id === "spring-cta") {
      pushLog(
        "click",
        `onPress("${liveConfig.label}") · spring(${liveConfig.stiffness}) · #${nextClicks}`,
      );
    } else if (activePreset.id === "telemetry-pill") {
      const nextMs = 11 + ((nextClicks * 7) % 19);
      setPingMs(nextMs);
      pushLog(
        "click",
        `ping() -> ${nextMs}ms · state=${liveConfig.badgeState} · #${nextClicks}`,
      );
    } else {
      pushLog(
        "click",
        `verifyBadge("${liveConfig.badgeState}") · tone=${liveConfig.tone} · #${nextClicks}`,
      );
    }
  }, [activePreset.id, clickCount, disabled, liveConfig, pushLog]);

  const previewSpring = useMemo(
    () =>
      reduced
        ? { duration: 0.01 }
        : {
            type: "spring" as const,
            stiffness: liveConfig.stiffness,
            damping: Math.max(16, Math.round(Math.sqrt(liveConfig.stiffness) * 1.4)),
            mass: 0.8,
          },
    [liveConfig.stiffness, reduced],
  );

  const lineCount = Math.max(7, codeText.split(/\r?\n/).length);

  if (state !== "ready") {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Booting interactive code sandbox…"
              : state === "error"
                ? "Code sandbox failed to hydrate"
                : "No playground presets available"
          }
          detail={
            state === "error"
              ? "Unable to initialize the live component preview harness."
              : state === "empty"
                ? "Configure at least one component preset to launch the sandbox."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const badgeMeta = BADGE_STATE_META[liveConfig.badgeState];
  const radiusClass = RADIUS_CLASS[liveConfig.radius];
  const toneClass = TONE_CLASSES[liveConfig.tone];

  return (
    <ProShell
      className={`@container flex h-full min-h-[380px] max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      {/* Top Workbench Header */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/80 px-3 py-2 @[580px]:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--accent-soft)] text-[var(--accent)]">
            <Code2 size={11} aria-hidden="true" />
          </span>
          <h3 className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)] @[580px]:text-[13px]">
            {title}
          </h3>
        </div>

        {/* 3 Preset Tabs + Actions */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            role="tablist"
            aria-label="Component presets"
            className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5"
          >
            {SANDBOX_PRESETS.map((preset) => {
              const selected = preset.id === activePreset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  disabled={disabled}
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`relative rounded-full px-2 py-0.5 text-[10px] font-medium transition-colors @[540px]:px-2.5 @[540px]:text-[10.5px] ${
                    selected
                      ? "text-[var(--fg)]"
                      : "text-[var(--muted)] hover:text-[var(--fg-2)]"
                  } disabled:cursor-not-allowed`}
                >
                  {selected && (
                    <motion.span
                      layoutId={`${uid}-preset-pill`}
                      transition={spring}
                      className="absolute inset-0 rounded-full border border-[var(--border-hi)] bg-[var(--surface-3)]"
                    />
                  )}
                  <span className="relative z-10">{preset.name}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            disabled={disabled}
            onClick={handleCopyCode}
            aria-label="Copy generated JSX code"
            className="inline-flex h-6 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 text-[10px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed"
          >
            {copied ? (
              <>
                <Check size={10} className="text-emerald-500" aria-hidden="true" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy size={10} aria-hidden="true" />
                <span className="hidden @[440px]:inline">Copy Code</span>
              </>
            )}
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={handleReset}
            aria-label="Reset current preset code to defaults"
            className="inline-flex h-6 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 text-[10px] font-medium text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed"
          >
            <RotateCcw size={10} aria-hidden="true" />
            <span className="hidden @[500px]:inline">Reset</span>
          </button>
        </div>
      </header>

      {/* Split Interactive Workbench */}
      <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-[var(--border)] @[620px]:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)] @[620px]:divide-x @[620px]:divide-y-0">
        {/* Left Pane: Structured Editable Props Config */}
        <section
          aria-label="Editable component props editor"
          className="flex min-h-[195px] flex-col bg-[var(--surface)]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/50 px-3 py-1.5">
            <label
              htmlFor={`${uid}-editor`}
              className="font-mono text-[10px] font-semibold text-[var(--fg-2)]"
            >
              props.config.json
            </label>
            <span
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9.5px] font-semibold ${
                parseResult.ok
                  ? "bg-emerald-500/12 text-[var(--fg)]"
                  : "bg-amber-500/15 text-[var(--fg)]"
              }`}
            >
              {parseResult.ok ? (
                <CheckCircle2
                  size={10}
                  className="text-emerald-500"
                  aria-hidden="true"
                />
              ) : (
                <AlertTriangle
                  size={10}
                  className="text-amber-500"
                  aria-hidden="true"
                />
              )}
              <span>{parseResult.ok ? "Synced" : "Check syntax"}</span>
            </span>
          </div>

          <div className="relative flex min-h-[140px] flex-1 overflow-hidden bg-[var(--canvas)]/45">
            {/* Line Numbers Gutter */}
            <div
              aria-hidden="true"
              className="select-none border-r border-[var(--border)] bg-[var(--surface-2)]/40 px-2.5 py-2.5 text-right font-mono text-[11px] leading-[1.6] tabular-nums text-[var(--muted)]"
            >
              {Array.from({ length: lineCount }).map((_, idx) => (
                <div key={idx}>{idx + 1}</div>
              ))}
            </div>

            <textarea
              id={`${uid}-editor`}
              spellCheck={false}
              disabled={disabled}
              value={codeText}
              onChange={(e) => handleCodeEdit(e.target.value)}
              aria-invalid={!parseResult.ok}
              aria-describedby={
                parseResult.error ? `${uid}-parse-error` : `${uid}-schema-hint`
              }
              className="h-full min-h-[140px] w-full flex-1 resize-none bg-transparent p-2.5 font-mono text-[11.5px] leading-[1.6] text-[var(--fg)] focus:outline-none disabled:cursor-not-allowed"
            />
          </div>

          {/* Inline Parse Feedback OR Quick Prop Knobs */}
          <div className="border-t border-[var(--border)] bg-[var(--surface-2)]/55 px-3 py-2">
            {parseResult.error ? (
              <p
                id={`${uid}-parse-error`}
                role="alert"
                className="flex items-center gap-1.5 font-mono text-[10px] text-[var(--fg)]"
              >
                <AlertTriangle
                  size={11}
                  className="shrink-0 text-amber-500"
                  aria-hidden="true"
                />
                <span className="truncate">{parseResult.error}</span>
              </p>
            ) : (
              <div
                id={`${uid}-schema-hint`}
                className="flex flex-wrap items-center justify-between gap-1.5"
              >
                <div className="flex flex-wrap items-center gap-1">
                  <span className="font-mono text-[9.5px] text-[var(--muted)]">
                    Tone:
                  </span>
                  {VALID_TONES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      disabled={disabled}
                      aria-pressed={liveConfig.tone === t}
                      onClick={() =>
                        applyQuickProp({ tone: t }, `Set tone -> "${t}"`)
                      }
                      className={`rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-medium transition ${
                        liveConfig.tone === t
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--fg)]"
                          : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--fg)]"
                      } disabled:cursor-not-allowed`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1">
                  <span className="font-mono text-[9.5px] text-[var(--muted)]">
                    State:
                  </span>
                  {VALID_BADGE_STATES.map((bs) => (
                    <button
                      key={bs}
                      type="button"
                      disabled={disabled}
                      aria-pressed={liveConfig.badgeState === bs}
                      onClick={() =>
                        applyQuickProp(
                          { badgeState: bs },
                          `Set badgeState -> "${bs}"`,
                        )
                      }
                      className={`rounded-md border px-1.5 py-0.5 font-mono text-[9px] font-medium transition ${
                        liveConfig.badgeState === bs
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--fg)]"
                          : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--fg)]"
                      } disabled:cursor-not-allowed`}
                    >
                      {bs}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right Pane: Live Interactive Preview + Console Log Pane */}
        <section
          aria-label="Live component preview and event console"
          className="flex min-h-[240px] flex-col bg-[var(--canvas)]/35"
        >
          {/* Live Interactive Stage */}
          <div className="dot-grid-bg relative flex min-h-[146px] flex-1 flex-col items-center justify-center gap-3 p-4">
            <div className="absolute inset-x-3 top-2 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-semibold text-[var(--muted)]">
                <Sparkles
                  size={10}
                  className="text-[var(--accent)]"
                  aria-hidden="true"
                />
                <span>&lt;{activePreset.componentName} /&gt;</span>
              </span>
              <span className="rounded-full border border-[var(--border)] bg-[var(--surface)]/90 px-2 py-0.5 font-mono text-[9px] tabular-nums text-[var(--muted)]">
                k={liveConfig.stiffness} · r={liveConfig.radius}
              </span>
            </div>

            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={activePreset.id}
                initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                transition={previewSpring}
                className="flex flex-col items-center"
              >
                {activePreset.id === "spring-cta" && (
                  <motion.button
                    type="button"
                    disabled={disabled}
                    layout
                    whileHover={
                      disabled || reduced ? undefined : { scale: 1.04, y: -2 }
                    }
                    whileTap={disabled || reduced ? undefined : { scale: 0.94 }}
                    transition={previewSpring}
                    onClick={handlePreviewInteraction}
                    className={`inline-flex items-center gap-2.5 border px-4 py-2.5 text-[12.5px] font-semibold tracking-tight transition-colors ${radiusClass} ${toneClass} disabled:cursor-not-allowed`}
                  >
                    <span className="relative flex h-2 w-2 items-center justify-center">
                      {liveConfig.badgeState === "live" && !reduced && (
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-current opacity-55" />
                      )}
                      <span
                        className={`relative inline-flex h-2 w-2 rounded-full ${
                          liveConfig.tone === "accent"
                            ? "bg-[var(--accent-fg)]"
                            : badgeMeta.dotClass
                        }`}
                      />
                    </span>
                    <span>{liveConfig.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                        liveConfig.tone === "accent"
                          ? "bg-black/20 text-[var(--accent-fg)]"
                          : "bg-[var(--surface-2)] text-[var(--fg-2)]"
                      }`}
                    >
                      {badgeMeta.label}
                    </span>
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </motion.button>
                )}

                {activePreset.id === "telemetry-pill" && (
                  <motion.button
                    type="button"
                    disabled={disabled}
                    layout
                    whileHover={
                      disabled || reduced ? undefined : { scale: 1.03, y: -1 }
                    }
                    whileTap={disabled || reduced ? undefined : { scale: 0.95 }}
                    transition={previewSpring}
                    onClick={handlePreviewInteraction}
                    className={`inline-flex items-center gap-2.5 border px-3.5 py-2 text-[11.5px] font-medium ${radiusClass} ${toneClass} disabled:cursor-not-allowed`}
                  >
                    <Radio
                      size={13}
                      aria-hidden="true"
                      className={
                        liveConfig.tone === "accent"
                          ? "text-[var(--accent-fg)]"
                          : "text-[var(--accent)]"
                      }
                    />
                    <span className="font-mono font-semibold">
                      {liveConfig.label}
                    </span>
                    <span className="h-3.5 w-[1px] bg-current opacity-20" />
                    <span className="inline-flex items-center gap-1 font-mono text-[10px] tabular-nums">
                      <Activity size={11} aria-hidden="true" />
                      {pingMs}ms
                    </span>
                    <span
                      className={`h-2 w-2 rounded-full ${
                        liveConfig.tone === "accent"
                          ? "bg-[var(--accent-fg)]"
                          : badgeMeta.dotClass
                      }`}
                    />
                  </motion.button>
                )}

                {activePreset.id === "status-badge" && (
                  <motion.button
                    type="button"
                    disabled={disabled}
                    layout
                    whileHover={disabled || reduced ? undefined : { scale: 1.04 }}
                    whileTap={disabled || reduced ? undefined : { scale: 0.94 }}
                    transition={previewSpring}
                    onClick={handlePreviewInteraction}
                    className={`inline-flex items-center gap-2 border px-3.5 py-2 text-[12px] font-semibold ${radiusClass} ${toneClass} disabled:cursor-not-allowed`}
                  >
                    {liveConfig.badgeState === "paused" ? (
                      <PauseCircle size={14} aria-hidden="true" />
                    ) : liveConfig.badgeState === "degraded" ? (
                      <AlertTriangle size={14} aria-hidden="true" />
                    ) : (
                      <ShieldCheck size={14} aria-hidden="true" />
                    )}
                    <span>{liveConfig.label}</span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-current/20 px-1.5 py-0.5 font-mono text-[9px] font-bold">
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          liveConfig.tone === "accent"
                            ? "bg-[var(--accent-fg)]"
                            : badgeMeta.dotClass
                        }`}
                      />
                      {badgeMeta.label}
                    </span>
                  </motion.button>
                )}
              </motion.div>
            </AnimatePresence>

            <p className="text-[10px] text-[var(--muted)]">
              Click the live component to fire events ·{" "}
              <span className="font-mono tabular-nums text-[var(--fg-2)]">
                {clickCount} {clickCount === 1 ? "event" : "events"}
              </span>
            </p>
          </div>

          {/* Interactive Event Console Pane */}
          <div className="flex h-[120px] shrink-0 flex-col border-t border-[var(--border)] bg-[var(--surface)]">
            <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-1">
              <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] font-semibold text-[var(--fg-2)]">
                <Terminal size={10} className="text-[var(--accent)]" aria-hidden="true" />
                CONSOLE
                <span className="rounded-full bg-[var(--surface-3)] px-1.5 py-0.2 text-[9px] tabular-nums text-[var(--muted)]">
                  {logs.length}
                </span>
              </span>

              <button
                type="button"
                disabled={disabled || logs.length === 0}
                aria-label="Clear console output"
                onClick={() => setLogs([])}
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[9.5px] text-[var(--muted)] transition hover:bg-[var(--surface-3)] hover:text-[var(--fg)] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 size={9.5} aria-hidden="true" />
                <span>Clear</span>
              </button>
            </div>

            <div
              role="log"
              aria-live="polite"
              aria-label="Sandbox interaction log"
              className="min-h-0 flex-1 overflow-y-auto px-3 py-1.5 font-mono text-[10px]"
            >
              {logs.length === 0 ? (
                <p className="py-3 text-center text-[var(--muted)]">
                  Console cleared — interact with the preview above.
                </p>
              ) : (
                <ul className="space-y-1">
                  {logs.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-baseline gap-2 leading-snug"
                    >
                      <span className="shrink-0 tabular-nums text-[var(--muted)]">
                        {entry.time}
                      </span>
                      <span
                        className={`shrink-0 rounded px-1 py-0.2 text-[8.5px] font-bold uppercase ${
                          entry.channel === "click"
                            ? "bg-[var(--accent-soft)] text-[var(--fg)]"
                            : entry.channel === "preset"
                              ? "bg-emerald-500/15 text-[var(--fg)]"
                              : "bg-[var(--surface-2)] text-[var(--fg-2)]"
                        }`}
                      >
                        {entry.channel}
                      </span>
                      <span className="min-w-0 truncate text-[var(--fg-2)]">
                        {entry.message}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>
    </ProShell>
  );
}

export default ProLiveCodeSandbox;
