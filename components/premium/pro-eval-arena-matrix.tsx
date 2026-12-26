"use client";

import { useMemo } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  Clock,
  Coins,
  Diff,
  Eye,
  EyeOff,
  Gauge,
  RotateCcw,
  Scale,
  SlidersHorizontal,
  Trophy,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type ArenaVote = "A" | "tie" | "B" | null;

export interface ArenaModelResponse {
  id: string;
  modelName: string;
  provider: string;
  latencyMs: number;
  throughputTps: number;
  costUsd: number;
  tokens: number;
  answer: string;
}

export interface RubricScores {
  accuracy: number;
  clarity: number;
}

export interface ProEvalArenaMatrixProps {
  title?: string;
  prompt?: string;
  modelA?: ArenaModelResponse;
  modelB?: ArenaModelResponse;
  showDiff?: boolean;
  defaultShowDiff?: boolean;
  onShowDiffChange?: (next: boolean) => void;
  blindMode?: boolean;
  defaultBlindMode?: boolean;
  onBlindModeChange?: (next: boolean) => void;
  vote?: ArenaVote;
  defaultVote?: ArenaVote;
  onVoteChange?: (vote: ArenaVote) => void;
  rubricA?: RubricScores;
  defaultRubricA?: RubricScores;
  onRubricAChange?: (scores: RubricScores) => void;
  rubricB?: RubricScores;
  defaultRubricB?: RubricScores;
  onRubricBChange?: (scores: RubricScores) => void;
  state?: "ready" | "loading" | "empty" | "error";
  onRetry?: () => void;
  disabled?: boolean;
  className?: string;
}

const DEFAULT_PROMPT =
  "Explain how to prevent stale reads right after a write in a multi-region Postgres setup.";

const DEFAULT_MODEL_A: ArenaModelResponse = {
  id: "model-a",
  modelName: "Sonnet 4.5",
  provider: "Anthropic",
  latencyMs: 428,
  throughputTps: 112,
  costUsd: 0.0041,
  tokens: 68,
  answer:
    "Route read-your-own-writes traffic to the primary node using a short sticky session cookie after every mutation. For secondary replicas, track the transaction LSN and block replica reads until pg_last_wal_replay_lsn() reaches that watermark, falling back to primary if replication lag exceeds 150ms.",
};

const DEFAULT_MODEL_B: ArenaModelResponse = {
  id: "model-b",
  modelName: "Pro 3.1 Preview",
  provider: "DeepMind",
  latencyMs: 615,
  throughputTps: 86,
  costUsd: 0.0068,
  tokens: 74,
  answer:
    "Route read-your-own-writes requests to the primary region with a brief sticky session token after each commit. On read replicas, propagate the write LSN in a signed header and wait until pg_last_wal_replay_lsn() passes that watermark, automatically failing over to the primary when lag exceeds 100ms.",
};

interface DiffToken {
  type: "equal" | "removed" | "added";
  text: string;
}

/** Deterministic word-level LCS diff preserving whitespace tokens cleanly. */
function computeWordDiff(textA: string, textB: string): {
  left: DiffToken[];
  right: DiffToken[];
  addedWords: number;
  removedWords: number;
  overlapPct: number;
} {
  const wordsA = textA.trim().split(/\s+/).filter(Boolean);
  const wordsB = textB.trim().split(/\s+/).filter(Boolean);
  const m = wordsA.length;
  const n = wordsB.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () =>
    new Array<number>(n + 1).fill(0),
  );

  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (wordsA[i] === wordsB[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const left: DiffToken[] = [];
  const right: DiffToken[] = [];
  let i = 0;
  let j = 0;
  let equalWords = 0;
  let removedWords = 0;
  let addedWords = 0;

  while (i < m && j < n) {
    if (wordsA[i] === wordsB[j]) {
      left.push({ type: "equal", text: wordsA[i] });
      right.push({ type: "equal", text: wordsB[j] });
      equalWords += 1;
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      left.push({ type: "removed", text: wordsA[i] });
      removedWords += 1;
      i += 1;
    } else {
      right.push({ type: "added", text: wordsB[j] });
      addedWords += 1;
      j += 1;
    }
  }
  while (i < m) {
    left.push({ type: "removed", text: wordsA[i] });
    removedWords += 1;
    i += 1;
  }
  while (j < n) {
    right.push({ type: "added", text: wordsB[j] });
    addedWords += 1;
    j += 1;
  }

  const totalMax = Math.max(m, n, 1);
  const overlapPct = Math.round((equalWords / totalMax) * 100);
  return { left, right, addedWords, removedWords, overlapPct };
}

function formatScore(scores: RubricScores): string {
  return ((scores.accuracy + scores.clarity) / 2).toFixed(1);
}

export default function ProEvalArenaMatrix({
  title = "Model Eval & Diff Arena",
  prompt = DEFAULT_PROMPT,
  modelA = DEFAULT_MODEL_A,
  modelB = DEFAULT_MODEL_B,
  showDiff,
  defaultShowDiff = true,
  onShowDiffChange,
  blindMode,
  defaultBlindMode = true,
  onBlindModeChange,
  vote,
  defaultVote = null,
  onVoteChange,
  rubricA,
  defaultRubricA = { accuracy: 8.5, clarity: 8.0 },
  onRubricAChange,
  rubricB,
  defaultRubricB = { accuracy: 9.0, clarity: 8.5 },
  onRubricBChange,
  state = "ready",
  onRetry,
  disabled = false,
  className = "",
}: ProEvalArenaMatrixProps) {
  const { spring, snappy, reduced } = useProMotion();

  const [isDiffOn, setIsDiffOn] = useControllable<boolean>(
    showDiff,
    defaultShowDiff,
    onShowDiffChange,
  );
  const [isBlind, setIsBlind] = useControllable<boolean>(
    blindMode,
    defaultBlindMode,
    onBlindModeChange,
  );
  const [lockedVote, setLockedVote] = useControllable<ArenaVote>(
    vote,
    defaultVote,
    onVoteChange,
  );
  const [scoresA, setScoresA] = useControllable<RubricScores>(
    rubricA,
    defaultRubricA,
    onRubricAChange,
  );
  const [scoresB, setScoresB] = useControllable<RubricScores>(
    rubricB,
    defaultRubricB,
    onRubricBChange,
  );

  const diff = useMemo(
    () => computeWordDiff(modelA.answer, modelB.answer),
    [modelA.answer, modelB.answer],
  );

  if (state !== "ready") {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Running side-by-side model evaluations…"
              : state === "error"
                ? "Evaluation harness failed"
                : "No candidate responses loaded"
          }
          detail={
            state === "error"
              ? "One of the model completions timed out before token alignment."
              : state === "empty"
                ? "Submit an evaluation prompt to compare Model A and Model B."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const identitiesHidden = isBlind && lockedVote === null;
  const fasterIsA = modelA.latencyMs <= modelB.latencyMs;
  const cheaperIsA = modelA.costUsd <= modelB.costUsd;

  const cards = [
    {
      side: "A" as const,
      data: modelA,
      tokens: diff.left,
      scores: scoresA,
      setScores: setScoresA,
      isWinner: lockedVote === "A",
      isLoser: lockedVote === "B",
      isFaster: fasterIsA,
      isCheaper: cheaperIsA,
    },
    {
      side: "B" as const,
      data: modelB,
      tokens: diff.right,
      scores: scoresB,
      setScores: setScoresB,
      isWinner: lockedVote === "B",
      isLoser: lockedVote === "A",
      isFaster: !fasterIsA,
      isCheaper: !cheaperIsA,
    },
  ];

  return (
    <ProShell
      className={`@container flex h-full max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      {/* Top Arena Controls */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--accent-soft)] text-[var(--accent)]">
            <Scale size={13} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
              {title}
            </h3>
            <p className="truncate text-[10px] text-[var(--muted)]">{prompt}</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Word-level Diff Toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={isDiffOn}
            disabled={disabled}
            onClick={() => setIsDiffOn((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
              isDiffOn
                ? "border-[var(--accent)]/45 bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-2)] hover:border-[var(--border-hi)]"
            } disabled:cursor-not-allowed`}
          >
            <Diff size={11} aria-hidden="true" />
            <span>Word Diff</span>
          </button>

          {/* Blind Mode Toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={isBlind}
            disabled={disabled}
            onClick={() => setIsBlind((prev) => !prev)}
            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10.5px] font-medium transition-colors ${
              isBlind
                ? "border-[var(--border-hi)] bg-[var(--surface-3)] text-[var(--fg)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--border-hi)]"
            } disabled:cursor-not-allowed`}
          >
            {identitiesHidden ? (
              <EyeOff size={11} aria-hidden="true" />
            ) : (
              <Eye size={11} aria-hidden="true" />
            )}
            <span>Blind</span>
          </button>
        </div>
      </div>

      {/* Diff Telemetry Strip */}
      {isDiffOn && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[10px]">
          <div className="flex items-center gap-2 font-mono">
            <span
              style={{ color: "color-mix(in srgb, #e11d48 68%, var(--fg))" }}
            >
              −{diff.removedWords} unique A
            </span>
            <span className="text-[var(--muted-2)]">·</span>
            <span
              style={{ color: "color-mix(in srgb, #10b981 66%, var(--fg))" }}
            >
              +{diff.addedWords} unique B
            </span>
          </div>
          <span className="font-mono text-[var(--muted)]">
            {diff.overlapPct}% lexical overlap
          </span>
        </div>
      )}

      {/* Side-by-Side Model Cards */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-2.5 overflow-y-auto p-3 @[560px]:grid-cols-2">
        {cards.map((card) => {
          const composite = formatScore(card.scores);
          const displayTitle = identitiesHidden
            ? `Model ${card.side}`
            : card.data.modelName;
          const displayProvider = identitiesHidden
            ? "Hidden until vote"
            : card.data.provider;

          return (
            <motion.section
              key={card.side}
              layout={!reduced}
              transition={spring}
              aria-label={`Candidate ${card.side}: ${displayTitle}`}
              className={`flex flex-col rounded-xl border p-2.5 transition-colors ${
                card.isWinner
                  ? "border-[var(--accent)]/60 bg-[var(--accent-soft)]/45"
                  : card.isLoser
                    ? "border-[var(--border)] bg-[var(--surface-2)]/30 opacity-75"
                    : "border-[var(--border)] bg-[var(--surface-2)]/50"
              }`}
            >
              {/* Card Header + Identity Reveal */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md font-mono text-[10.5px] font-bold ${
                      card.isWinner
                        ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                        : "border border-[var(--border-hi)] bg-[var(--surface)] text-[var(--fg)]"
                    }`}
                  >
                    {card.side}
                  </span>
                  <div className="min-w-0">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={identitiesHidden ? "blind" : "revealed"}
                        initial={
                          reduced ? { opacity: 1 } : { opacity: 0, y: -3 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        exit={reduced ? { opacity: 0 } : { opacity: 0, y: 3 }}
                        transition={snappy}
                        className="flex items-center gap-1.5"
                      >
                        <span className="truncate text-[11.5px] font-semibold text-[var(--fg)]">
                          {displayTitle}
                        </span>
                        {!identitiesHidden && isBlind && lockedVote && (
                          <span className="rounded bg-[var(--surface-3)] px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-[var(--accent)]">
                            Revealed
                          </span>
                        )}
                      </motion.div>
                    </AnimatePresence>
                    <p className="truncate text-[9.5px] text-[var(--muted)]">
                      {displayProvider}
                    </p>
                  </div>
                </div>

                {card.isWinner ? (
                  <motion.span
                    initial={
                      reduced ? { opacity: 1 } : { opacity: 0, scale: 0.85 }
                    }
                    animate={{ opacity: 1, scale: 1 }}
                    transition={spring}
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent)] px-2 py-0.5 text-[9.5px] font-semibold text-[var(--accent-fg)]"
                  >
                    <Trophy size={9} aria-hidden="true" />
                    Winner
                  </motion.span>
                ) : (
                  <span className="shrink-0 rounded-md border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[var(--fg)]">
                    {composite}/10
                  </span>
                )}
              </div>

              {/* Micro-Scoreboard: Latency, Throughput, Cost */}
              <div className="mt-2 grid grid-cols-3 gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1 font-mono text-[9.5px] tabular-nums">
                <div className="flex items-center gap-1 text-[var(--muted)]">
                  <Clock size={9} aria-hidden="true" />
                  <span
                    className={
                      card.isFaster ? "font-semibold text-[var(--fg)]" : ""
                    }
                  >
                    {card.data.latencyMs}ms
                  </span>
                </div>
                <div className="flex items-center justify-center gap-1 text-[var(--muted)]">
                  <Gauge size={9} aria-hidden="true" />
                  <span>{card.data.throughputTps} t/s</span>
                </div>
                <div className="flex items-center justify-end gap-1 text-[var(--muted)]">
                  <Coins size={9} aria-hidden="true" />
                  <span
                    className={
                      card.isCheaper ? "font-semibold text-[var(--fg)]" : ""
                    }
                  >
                    ${card.data.costUsd.toFixed(4)}
                  </span>
                </div>
              </div>

              {/* Answer Body with Optional Word-Level Diff */}
              <div className="mt-2 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)]/80 p-2 text-[11.5px] leading-[1.58] text-[var(--fg-2)]">
                {isDiffOn ? (
                  <p>
                    {card.tokens.map((tok, idx) => {
                      const spacer = idx < card.tokens.length - 1 ? " " : "";
                      if (tok.type === "equal") {
                        return (
                          <span key={`${card.side}-${idx}`}>
                            {tok.text}
                            {spacer}
                          </span>
                        );
                      }
                      const isRemoved = tok.type === "removed";
                      return (
                        <span key={`${card.side}-${idx}`}>
                          <span
                            className="rounded px-0.5 font-medium"
                            style={{
                              backgroundColor: isRemoved
                                ? "color-mix(in srgb, #e11d48 15%, transparent)"
                                : "color-mix(in srgb, #10b981 15%, transparent)",
                              color: isRemoved
                                ? "color-mix(in srgb, #e11d48 68%, var(--fg))"
                                : "color-mix(in srgb, #10b981 66%, var(--fg))",
                            }}
                          >
                            {tok.text}
                          </span>
                          {spacer}
                        </span>
                      );
                    })}
                  </p>
                ) : (
                  <p>{card.data.answer}</p>
                )}
              </div>

              {/* Interactive Rubric Sliders (Accuracy & Clarity) */}
              <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[var(--border)] pt-2">
                <label className="flex flex-col gap-0.5">
                  <span className="flex items-center justify-between text-[9.5px] text-[var(--muted)]">
                    <span className="inline-flex items-center gap-1">
                      <SlidersHorizontal size={8} aria-hidden="true" />
                      Accuracy
                    </span>
                    <span className="font-mono font-semibold tabular-nums text-[var(--fg)]">
                      {card.scores.accuracy.toFixed(1)}
                    </span>
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={0.5}
                    disabled={disabled}
                    value={card.scores.accuracy}
                    aria-label={`Model ${card.side} Accuracy score`}
                    onChange={(e) =>
                      card.setScores((prev) => ({
                        ...prev,
                        accuracy: Number(e.target.value),
                      }))
                    }
                    className="nudge-range h-1 w-full cursor-pointer disabled:cursor-not-allowed"
                  />
                </label>

                <label className="flex flex-col gap-0.5">
                  <span className="flex items-center justify-between text-[9.5px] text-[var(--muted)]">
                    <span>Clarity</span>
                    <span className="font-mono font-semibold tabular-nums text-[var(--fg)]">
                      {card.scores.clarity.toFixed(1)}
                    </span>
                  </span>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    step={0.5}
                    disabled={disabled}
                    value={card.scores.clarity}
                    aria-label={`Model ${card.side} Clarity score`}
                    onChange={(e) =>
                      card.setScores((prev) => ({
                        ...prev,
                        clarity: Number(e.target.value),
                      }))
                    }
                    className="nudge-range h-1 w-full cursor-pointer disabled:cursor-not-allowed"
                  />
                </label>
              </div>
            </motion.section>
          );
        })}
      </div>

      {/* Winner Lock Vote Dock */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-2)]/75 px-3 py-2">
        <div
          role="group"
          aria-label="Cast evaluation vote"
          className="flex flex-1 items-center gap-1.5"
        >
          {(
            [
              { id: "A", label: "Vote A" },
              { id: "tie", label: "Tie" },
              { id: "B", label: "Vote B" },
            ] as const
          ).map((choice) => {
            const isChosen = lockedVote === choice.id;
            return (
              <motion.button
                key={choice.id}
                type="button"
                disabled={disabled}
                aria-pressed={isChosen}
                whileTap={reduced ? undefined : { scale: 0.96 }}
                transition={snappy}
                onClick={() => setLockedVote(choice.id)}
                className={`inline-flex flex-1 items-center justify-center gap-1 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                  isChosen
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-2)] hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
                } disabled:cursor-not-allowed`}
              >
                {isChosen && <Check size={11} aria-hidden="true" />}
                <span>{choice.label}</span>
              </motion.button>
            );
          })}
        </div>

        <AnimatePresence>
          {lockedVote && (
            <motion.button
              type="button"
              disabled={disabled}
              initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.9 }}
              transition={snappy}
              onClick={() => setLockedVote(null)}
              aria-label="Reset evaluation vote"
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-[10.5px] font-medium text-[var(--muted)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed"
            >
              <RotateCcw size={11} aria-hidden="true" />
              <span>Reset</span>
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </ProShell>
  );
}
