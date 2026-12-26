"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { motion } from "motion/react";
import {
  ArrowRight,
  Binary,
  Hash,
  KeyRound,
  Maximize2,
  RotateCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useInViewActive,
  useProMotion,
} from "./_shared/motion";

export type CipherMode = "glyphs" | "binary" | "hex";
export type CipherSweepDirection = "ltr" | "center-out";
export type CipherSpeed = "fast" | "medium" | "dramatic";

export interface ProCipherDecodeRevealProps {
  title?: string;
  phrase?: string;
  defaultPhrase?: string;
  onPhraseChange?: (phrase: string) => void;
  mode?: CipherMode;
  defaultMode?: CipherMode;
  onModeChange?: (mode: CipherMode) => void;
  direction?: CipherSweepDirection;
  defaultDirection?: CipherSweepDirection;
  onDirectionChange?: (direction: CipherSweepDirection) => void;
  speed?: CipherSpeed;
  defaultSpeed?: CipherSpeed;
  onSpeedChange?: (speed: CipherSpeed) => void;
  presets?: string[];
  autoPlay?: boolean;
  onDecodeComplete?: (phrase: string) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

export const DEFAULT_CIPHER_PHRASES: string[] = [
  "ENGINEERED FOR MOTION",
  "ZERO LATENCY EDGE",
  "CRYPTOGRAPHIC PRECISION",
];

const CIPHER_CHARSETS: Record<CipherMode, string> = {
  glyphs: "!@#$%&*+?<>{}[]/=^~§∆Ωλ",
  binary: "01",
  hex: "0123456789ABCDEF",
};

const SPEED_DURATION_MS: Record<CipherSpeed, number> = {
  fast: 580,
  medium: 1180,
  dramatic: 2200,
};

const MODE_META: ReadonlyArray<{ id: CipherMode; label: string }> = [
  { id: "glyphs", label: "Glyphs" },
  { id: "binary", label: "Binary" },
  { id: "hex", label: "Hex" },
];

const SPEED_META: ReadonlyArray<{ id: CipherSpeed; label: string }> = [
  { id: "fast", label: "Fast" },
  { id: "medium", label: "Medium" },
  { id: "dramatic", label: "Dramatic" },
];

/** Deterministic glyph picker so render is pure, jitter-free, and SSR-safe. */
function pickDeterministicGlyph(
  mode: CipherMode,
  charIndex: number,
  tick: number,
  seed: number,
): string {
  const charset = CIPHER_CHARSETS[mode];
  const hash =
    ((charIndex + 1) * 73856093) ^
    ((tick + 1) * 19349663) ^
    ((seed + 1) * 83492791);
  const idx = Math.abs(hash) % charset.length;
  return charset[idx] ?? "#";
}

/** Normalized threshold in [0..1] when character at `index` locks into place. */
function charLockThreshold(
  index: number,
  total: number,
  direction: CipherSweepDirection,
): number {
  if (total <= 1) return 0.5;
  if (direction === "ltr") {
    return (index / (total - 1)) * 0.82 + 0.14;
  }
  const center = (total - 1) / 2;
  const maxDist = Math.max(1, center);
  const distNorm = Math.abs(index - center) / maxDist;
  return distNorm * 0.82 + 0.14;
}

interface DecodeFrame {
  progress: number;
  tick: number;
  running: boolean;
}

export function ProCipherDecodeReveal({
  title = "Cryptographic Decode Reveal",
  phrase,
  defaultPhrase = DEFAULT_CIPHER_PHRASES[0],
  onPhraseChange,
  mode,
  defaultMode = "glyphs",
  onModeChange,
  direction,
  defaultDirection = "ltr",
  onDirectionChange,
  speed,
  defaultSpeed = "medium",
  onSpeedChange,
  presets = DEFAULT_CIPHER_PHRASES,
  autoPlay = true,
  onDecodeComplete,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProCipherDecodeRevealProps) {
  const uid = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const inView = useInViewActive(rootRef);
  const { spring, snappy, reduced } = useProMotion();

  const [targetPhrase, setTargetPhrase] = useControllable<string>(
    phrase,
    defaultPhrase,
    onPhraseChange,
  );
  const [activeMode, setActiveMode] = useControllable<CipherMode>(
    mode,
    defaultMode,
    onModeChange,
  );
  const [activeDirection, setActiveDirection] =
    useControllable<CipherSweepDirection>(
      direction,
      defaultDirection,
      onDirectionChange,
    );
  const [activeSpeed, setActiveSpeed] = useControllable<CipherSpeed>(
    speed,
    defaultSpeed,
    onSpeedChange,
  );

  // Deterministic initial decoded state for SSR hydration parity
  const [frame, setFrame] = useState<DecodeFrame>({
    progress: 1,
    tick: 0,
    running: false,
  });
  const [runSeed, setRunSeed] = useState<number>(autoPlay ? 1 : 0);

  const onCompleteRef = useRef(onDecodeComplete);
  useEffect(() => {
    onCompleteRef.current = onDecodeComplete;
  }, [onDecodeComplete]);

  const activeRunIdRef = useRef<number>(0);
  const completedRunIdRef = useRef<number>(0);
  const accumulatedMsRef = useRef<number>(0);

  const normalizedPhrase = targetPhrase.length > 0 ? targetPhrase : "NUDGE PRO";

  const triggerReplay = useCallback(() => {
    if (disabled) return;
    setRunSeed((s) => s + 1);
  }, [disabled]);

  // Run RAF decode sweep when runSeed > 0; pauses without burning frames when offscreen
  useEffect(() => {
    if (state !== "ready" || disabled || reduced || runSeed === 0) return;

    if (activeRunIdRef.current !== runSeed) {
      activeRunIdRef.current = runSeed;
      accumulatedMsRef.current = 0;
    }

    // Already decoded this run or currently scrolled out of view
    if (completedRunIdRef.current === runSeed || !inView) return;

    const durationMs = SPEED_DURATION_MS[activeSpeed];
    let rafId = 0;
    let lastTs = 0;
    let finished = false;

    const step = (ts: number) => {
      if (lastTs === 0) lastTs = ts;
      const dt = Math.min(64, Math.max(0, ts - lastTs));
      lastTs = ts;

      accumulatedMsRef.current += dt;
      const p = Math.min(1, accumulatedMsRef.current / durationMs);
      const tick = Math.floor(accumulatedMsRef.current / 38);

      if (p >= 1) {
        finished = true;
        completedRunIdRef.current = runSeed;
        setFrame({ progress: 1, tick, running: false });
        onCompleteRef.current?.(normalizedPhrase);
        return;
      }
      setFrame({ progress: p, tick, running: true });
      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId && !finished) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [
    activeDirection,
    activeMode,
    activeSpeed,
    disabled,
    inView,
    normalizedPhrase,
    reduced,
    runSeed,
    state,
  ]);

  const effectiveProgress = reduced ? 1 : frame.progress;
  const isDecoding = !reduced && frame.running && effectiveProgress < 1;

  const chars = useMemo(() => {
    const list = Array.from(normalizedPhrase);
    const total = list.length;
    return list.map((ch, idx) => {
      if (ch === " ") {
        return {
          key: idx,
          display: " ",
          status: "space" as const,
        };
      }
      const threshold = charLockThreshold(idx, total, activeDirection);
      const locked = effectiveProgress >= threshold || effectiveProgress >= 0.999;
      const isWavefront =
        !locked && effectiveProgress >= Math.max(0, threshold - 0.16);
      return {
        key: idx,
        display: locked
          ? ch
          : pickDeterministicGlyph(activeMode, idx, frame.tick, runSeed),
        status: locked
          ? ("locked" as const)
          : isWavefront
            ? ("wavefront" as const)
            : ("scrambled" as const),
      };
    });
  }, [
    activeDirection,
    activeMode,
    effectiveProgress,
    frame.tick,
    normalizedPhrase,
    runSeed,
  ]);

  const nonSpaceTotal = useMemo(
    () => chars.filter((c) => c.status !== "space").length,
    [chars],
  );
  const lockedCount = useMemo(
    () => chars.filter((c) => c.status === "locked").length,
    [chars],
  );
  const progressPct = Math.round(effectiveProgress * 100);

  if (state !== "ready") {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Initializing cipher decode engine…"
              : state === "error"
                ? "Cipher decoder failed to load"
                : "No headline provided"
          }
          detail={
            state === "error"
              ? "Unable to start cryptographic character reveal pipeline."
              : state === "empty"
                ? "Provide a phrase or custom text input to decode."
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
      <div ref={rootRef} className="flex h-full min-h-0 flex-1 flex-col">
        {/* Header Bar: Mode Switcher & Replay */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/80 px-3 py-2 @[580px]:px-4">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-[var(--accent-soft)] text-[var(--accent)]">
              <KeyRound size={11} aria-hidden="true" />
            </span>
            <h3 className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)] @[580px]:text-[13px]">
              {title}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Glyphs / Binary / Hex Mode Switcher */}
            <div
              role="radiogroup"
              aria-label="Cipher alphabet mode"
              className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5"
            >
              {MODE_META.map((item) => {
                const selected = activeMode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    disabled={disabled}
                    onClick={() => {
                      setActiveMode(item.id);
                      triggerReplay();
                    }}
                    className={`relative inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold transition-colors @[540px]:px-2.5 ${
                      selected
                        ? "text-[var(--fg)]"
                        : "text-[var(--muted)] hover:text-[var(--fg-2)]"
                    } disabled:cursor-not-allowed`}
                  >
                    {selected && (
                      <motion.span
                        layoutId={`${uid}-cipher-mode`}
                        transition={spring}
                        className="absolute inset-0 rounded-full border border-[var(--border-hi)] bg-[var(--surface-3)]"
                      />
                    )}
                    <span className="relative z-10 inline-flex items-center gap-1">
                      {item.id === "glyphs" ? (
                        <Sparkles size={9.5} aria-hidden="true" />
                      ) : item.id === "binary" ? (
                        <Binary size={9.5} aria-hidden="true" />
                      ) : (
                        <Hash size={9.5} aria-hidden="true" />
                      )}
                      <span>{item.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Replay Decode Button */}
            <motion.button
              type="button"
              disabled={disabled}
              whileTap={disabled || reduced ? undefined : { scale: 0.94 }}
              transition={snappy}
              onClick={triggerReplay}
              className="inline-flex h-6 items-center gap-1 rounded-full bg-[var(--accent)] px-2.5 text-[10px] font-semibold text-[var(--accent-fg)] transition hover:brightness-110 disabled:cursor-not-allowed"
            >
              <RotateCw
                size={10}
                aria-hidden="true"
                className={isDecoding ? "animate-spin" : ""}
              />
              <span>Replay Decode</span>
            </motion.button>
          </div>
        </header>

        {/* Main Cryptographic Display Stage */}
        <div
          className="dot-grid-bg relative flex min-h-[168px] flex-1 flex-col items-center justify-center gap-3 overflow-hidden bg-[var(--canvas)]/55 px-4 py-6 text-center @[580px]:min-h-[195px] @[580px]:px-8"
          style={{
            backgroundImage:
              "radial-gradient(circle at 50% 45%, var(--accent-soft), transparent 62%)",
          }}
        >
          {/* Live Decode Telemetry Strip */}
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface)]/90 px-2.5 py-0.5 font-mono text-[9.5px] font-semibold text-[var(--fg-2)]">
              <ShieldCheck
                size={10}
                aria-hidden="true"
                className={
                  isDecoding ? "text-[var(--accent)]" : "text-emerald-500"
                }
              />
              <span>
                {reduced
                  ? "INSTANT REVEAL · REDUCED MOTION"
                  : isDecoding
                    ? `DECODING · ${activeMode.toUpperCase()}`
                    : "VERIFIED PLAINTEXT"}
              </span>
            </span>

            <span className="rounded-full border border-[var(--border)] bg-[var(--surface)]/90 px-2 py-0.5 font-mono text-[9.5px] tabular-nums text-[var(--muted)]">
              {lockedCount}/{nonSpaceTotal} chars · {progressPct}%
            </span>
          </div>

          {/* Zero-Jitter Monospace Headline Display */}
          <div
            aria-label={normalizedPhrase}
            className="w-full max-w-[920px] select-text rounded-2xl border border-[var(--border-hi)] bg-[var(--surface)]/90 px-4 py-5 shadow-sm backdrop-blur-sm @[580px]:px-7 @[580px]:py-6"
          >
            <p
              aria-hidden="true"
              className="break-words font-mono text-[20px] font-bold leading-[1.28] tracking-[0.04em] tabular-nums @[460px]:text-[26px] @[680px]:text-[34px] @[960px]:text-[42px]"
            >
              {chars.map((cell) => {
                if (cell.status === "space") {
                  return <span key={cell.key}> </span>;
                }
                return (
                  <span
                    key={cell.key}
                    className={`inline-block w-[1ch] text-center transition-colors duration-100 ${
                      cell.status === "locked"
                        ? "text-[var(--fg)]"
                        : cell.status === "wavefront"
                          ? "text-[var(--accent)]"
                          : "text-[var(--muted)] opacity-75"
                    }`}
                  >
                    {cell.display}
                  </span>
                );
              })}
            </p>
            <span className="sr-only" aria-live="polite">
              {isDecoding
                ? `Decoding headline in ${activeMode} mode`
                : `Decoded headline: ${normalizedPhrase}`}
            </span>

            {/* Synchronized Hairline Sweep Progress Bar */}
            <div
              aria-hidden="true"
              className="mx-auto mt-4 h-[3px] w-full max-w-[340px] overflow-hidden rounded-full bg-[var(--surface-3)]"
            >
              <div
                className={`h-full rounded-full bg-[var(--accent)] ${
                  activeDirection === "center-out" ? "mx-auto" : ""
                }`}
                style={{
                  width: `${Math.max(4, progressPct)}%`,
                }}
              />
            </div>
          </div>
        </div>

        {/* Bottom Controls: Custom Phrase Input, Sweep Direction & Speed */}
        <footer className="shrink-0 space-y-2.5 border-t border-[var(--border)] bg-[var(--surface-2)]/80 px-3 py-2.5 @[580px]:px-4">
          {/* Editable Custom Phrase Input + Quick Presets */}
          <div className="flex flex-col gap-2 @[560px]:flex-row @[560px]:items-center">
            <div className="relative flex min-w-0 flex-1 items-center">
              <label htmlFor={`${uid}-phrase-input`} className="sr-only">
                Custom headline to decode
              </label>
              <input
                id={`${uid}-phrase-input`}
                type="text"
                maxLength={54}
                disabled={disabled}
                value={targetPhrase}
                placeholder="Type a custom headline to decode…"
                onChange={(e) => {
                  setTargetPhrase(e.target.value);
                  triggerReplay();
                }}
                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 font-mono text-[11px] text-[var(--fg)] placeholder:text-[var(--muted)] transition focus:border-[var(--accent)] focus:outline-none disabled:cursor-not-allowed"
              />
            </div>

            {presets.length > 0 && (
              <div className="flex flex-wrap items-center gap-1">
                {presets.slice(0, 3).map((preset, idx) => {
                  const isCurrent = targetPhrase === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        setTargetPhrase(preset);
                        triggerReplay();
                      }}
                      className={`rounded-lg border px-2 py-1 font-mono text-[9.5px] font-medium transition ${
                        isCurrent
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--fg)]"
                          : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
                      } disabled:cursor-not-allowed`}
                    >
                      0{idx + 1}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Direction & Speed Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Sweep Direction Toggle */}
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[9.5px] text-[var(--muted)]">
                Sweep:
              </span>
              <div
                role="radiogroup"
                aria-label="Decode sweep direction"
                className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5"
              >
                {(
                  [
                    { id: "ltr", label: "Left → Right" },
                    { id: "center-out", label: "Center-Out" },
                  ] as const
                ).map((dir) => {
                  const selected = activeDirection === dir.id;
                  return (
                    <button
                      key={dir.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={disabled}
                      onClick={() => {
                        setActiveDirection(dir.id);
                        triggerReplay();
                      }}
                      className={`relative inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9.5px] font-semibold transition-colors ${
                        selected
                          ? "text-[var(--fg)]"
                          : "text-[var(--muted)] hover:text-[var(--fg-2)]"
                      } disabled:cursor-not-allowed`}
                    >
                      {selected && (
                        <motion.span
                          layoutId={`${uid}-sweep-dir`}
                          transition={spring}
                          className="absolute inset-0 rounded-full border border-[var(--border-hi)] bg-[var(--surface-3)]"
                        />
                      )}
                      <span className="relative z-10 inline-flex items-center gap-1">
                        {dir.id === "ltr" ? (
                          <ArrowRight size={9} aria-hidden="true" />
                        ) : (
                          <Maximize2 size={9} aria-hidden="true" />
                        )}
                        <span>{dir.label}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Speed Selector */}
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[9.5px] text-[var(--muted)]">
                Speed:
              </span>
              <div
                role="radiogroup"
                aria-label="Decode speed"
                className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--surface)] p-0.5"
              >
                {SPEED_META.map((sp) => {
                  const selected = activeSpeed === sp.id;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      disabled={disabled}
                      onClick={() => {
                        setActiveSpeed(sp.id);
                        triggerReplay();
                      }}
                      className={`relative rounded-full px-2 py-0.5 text-[9.5px] font-semibold transition-colors ${
                        selected
                          ? "text-[var(--fg)]"
                          : "text-[var(--muted)] hover:text-[var(--fg-2)]"
                      } disabled:cursor-not-allowed`}
                    >
                      {selected && (
                        <motion.span
                          layoutId={`${uid}-cipher-speed`}
                          transition={spring}
                          className="absolute inset-0 rounded-full border border-[var(--border-hi)] bg-[var(--surface-3)]"
                        />
                      )}
                      <span className="relative z-10">{sp.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </footer>
      </div>
    </ProShell>
  );
}

export default ProCipherDecodeReveal;
