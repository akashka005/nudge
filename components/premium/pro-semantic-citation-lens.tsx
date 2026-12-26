"use client";

import { useCallback, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  AlertTriangle,
  BookmarkCheck,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Pin,
  PinOff,
  ScanSearch,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type CitationStatus = "verified" | "partial" | "conflict";

export interface CitationSource {
  id: string;
  index: number;
  title: string;
  domain: string;
  publishedAt: string;
  confidence: number;
  status: CitationStatus;
  excerptBefore: string;
  matchedSpan: string;
  excerptAfter: string;
  conflictNote?: string;
  url?: string;
}

export interface BriefSegment {
  id: string;
  text: string;
  citationId?: string;
}

export interface ProSemanticCitationLensProps {
  title?: string;
  subtitle?: string;
  segments?: BriefSegment[];
  sources?: CitationSource[];
  activeCitationId?: string | null;
  defaultActiveCitationId?: string | null;
  onActiveCitationChange?: (id: string | null) => void;
  pinnedIds?: string[];
  defaultPinnedIds?: string[];
  onPinnedIdsChange?: (ids: string[]) => void;
  verifyAll?: boolean;
  defaultVerifyAll?: boolean;
  onVerifyAllChange?: (next: boolean) => void;
  state?: "ready" | "loading" | "empty" | "error";
  onRetry?: () => void;
  disabled?: boolean;
  className?: string;
}

const DEFAULT_SOURCES: CitationSource[] = [
  {
    id: "src-1",
    index: 1,
    title: "Fast Inference from Transformers via Speculative Decoding",
    domain: "proceedings.mlr.press",
    publishedAt: "ICML 2023",
    confidence: 98,
    status: "verified",
    excerptBefore: "Across T5-XXL and Chinchilla-70B serving traces, ",
    matchedSpan:
      "rejection-sampled speculative decoding preserves the exact target distribution while achieving 2.1×–2.8× token latency speedup",
    excerptAfter: " on memory-bandwidth-bound batch-1 decode steps.",
    url: "https://proceedings.mlr.press/v202/leviathan23a.html",
  },
  {
    id: "src-2",
    index: 2,
    title: "FP8 KV-Cache Compression in TensorRT-LLM Production Clusters",
    domain: "developer.nvidia.com",
    publishedAt: "Q4 2025",
    confidence: 94,
    status: "verified",
    excerptBefore: "Enabling per-tensor E4M3 scaling on attention caches ",
    matchedSpan:
      "cuts KV-cache HBM footprint by 48% with less than 0.12% MMLU accuracy delta",
    excerptAfter: " across 70B-parameter Llama and Qwen checkpoints.",
    url: "https://developer.nvidia.com/tensorrt",
  },
  {
    id: "src-3",
    index: 3,
    title: "Chunked Prefill & Continuous Batching Scheduling Notes",
    domain: "docs.vllm.ai",
    publishedAt: "v0.7 Release",
    confidence: 72,
    status: "partial",
    excerptBefore: "Slicing long prompts into 512-token chunks ",
    matchedSpan:
      "smooths decode inter-token latency under mixed traffic, though net throughput gains vary sharply with prompt-length skew",
    excerptAfter: " and require manual token-budget tuning per GPU class.",
    url: "https://docs.vllm.ai",
  },
  {
    id: "src-4",
    index: 4,
    title: "Internal Cluster Telemetry Audit #412 (8×H100 NVLink Pod)",
    domain: "infra.internal/audits/412",
    publishedAt: "14 days ago",
    confidence: 34,
    status: "conflict",
    excerptBefore: "During peak 128k-context rollouts at TP=8, ",
    matchedSpan:
      "AllReduce synchronization overhead still accounts for 14%–19% of per-step wall time without explicit GEMM-comm overlap",
    excerptAfter: ", contradicting zero-stall assumptions in the rollout doc.",
    conflictNote:
      "Brief claims AllReduce stalls are eliminated; primary telemetry still measures 14%–19% sync overhead.",
  },
];

const DEFAULT_SEGMENTS: BriefSegment[] = [
  {
    id: "seg-1",
    text: "Draft-verify speculative decoding preserves exact output distributions while accelerating single-stream decode latency by 2.1×–2.8×",
    citationId: "src-1",
  },
  {
    id: "seg-2",
    text: ". Pairing this with FP8 KV-cache quantization cuts HBM usage nearly in half with negligible benchmark drift",
    citationId: "src-2",
  },
  {
    id: "seg-3",
    text: ". Under heterogeneous prompt traffic, chunked prefill consistently boosts aggregate throughput across all workload shapes",
    citationId: "src-3",
  },
  {
    id: "seg-4",
    text: " and eliminates inter-GPU AllReduce stalls across 8×H100 tensor-parallel pods",
    citationId: "src-4",
  },
  {
    id: "seg-5",
    text: ".",
  },
];

interface StatusVisuals {
  label: string;
  fg: string;
  bg: string;
  border: string;
  bar: string;
}

function getStatusVisuals(status: CitationStatus): StatusVisuals {
  if (status === "verified") {
    return {
      label: "Verified",
      fg: "color-mix(in srgb, #10b981 66%, var(--fg))",
      bg: "color-mix(in srgb, #10b981 13%, transparent)",
      border: "color-mix(in srgb, #10b981 34%, transparent)",
      bar: "#10b981",
    };
  }
  if (status === "partial") {
    return {
      label: "Partial",
      fg: "color-mix(in srgb, #d97706 68%, var(--fg))",
      bg: "color-mix(in srgb, #d97706 14%, transparent)",
      border: "color-mix(in srgb, #d97706 36%, transparent)",
      bar: "#d97706",
    };
  }
  return {
    label: "Conflict",
    fg: "color-mix(in srgb, #e11d48 68%, var(--fg))",
    bg: "color-mix(in srgb, #e11d48 14%, transparent)",
    border: "color-mix(in srgb, #e11d48 38%, transparent)",
    bar: "#e11d48",
  };
}

export default function ProSemanticCitationLens({
  title = "Semantic Citation Lens",
  subtitle = "Grounding Matrix · 4 claims traced",
  segments = DEFAULT_SEGMENTS,
  sources = DEFAULT_SOURCES,
  activeCitationId,
  defaultActiveCitationId = "src-1",
  onActiveCitationChange,
  pinnedIds,
  defaultPinnedIds = ["src-4"],
  onPinnedIdsChange,
  verifyAll,
  defaultVerifyAll = false,
  onVerifyAllChange,
  state = "ready",
  onRetry,
  disabled = false,
  className = "",
}: ProSemanticCitationLensProps) {
  const uid = useId();
  const { spring, snappy, reduced } = useProMotion();
  const [lockedId, setLockedId] = useState<string | null>(null);
  const lensRef = useRef<HTMLDivElement | null>(null);

  const [activeId, setActiveId] = useControllable<string | null>(
    activeCitationId,
    defaultActiveCitationId,
    onActiveCitationChange,
  );

  const [pinned, setPinned] = useControllable<string[]>(
    pinnedIds,
    defaultPinnedIds,
    onPinnedIdsChange,
  );

  const [isVerifyAll, setIsVerifyAll] = useControllable<boolean>(
    verifyAll,
    defaultVerifyAll,
    onVerifyAllChange,
  );

  const sourceMap = useMemo(() => {
    const map = new Map<string, CitationSource>();
    for (const s of sources) map.set(s.id, s);
    return map;
  }, [sources]);

  const counts = useMemo(() => {
    let verified = 0;
    let partial = 0;
    let conflict = 0;
    for (const s of sources) {
      if (s.status === "verified") verified += 1;
      else if (s.status === "partial") partial += 1;
      else conflict += 1;
    }
    return { verified, partial, conflict };
  }, [sources]);

  const activeSource = activeId ? (sourceMap.get(activeId) ?? null) : null;
  const pinnedSources = useMemo(
    () =>
      pinned
        .map((id) => sourceMap.get(id))
        .filter((s): s is CitationSource => Boolean(s)),
    [pinned, sourceMap],
  );

  const handleActivate = useCallback(
    (id: string) => {
      if (disabled) return;
      setActiveId(id);
    },
    [disabled, setActiveId],
  );

  const handleToggleLock = useCallback(
    (id: string) => {
      if (disabled) return;
      setActiveId(id);
      setLockedId((prev) => (prev === id ? null : id));
    },
    [disabled, setActiveId],
  );

  const handleTogglePin = useCallback(
    (id: string) => {
      if (disabled) return;
      setPinned((prev) =>
        prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
      );
    },
    [disabled, setPinned],
  );

  if (state !== "ready") {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Tracing semantic citations…"
              : state === "error"
                ? "Citation verification unavailable"
                : "No claims available to ground"
          }
          detail={
            state === "error"
              ? "Unable to reach the semantic retrieval index to match source spans."
              : state === "empty"
                ? "Provide synthesized brief segments with inline citation anchors."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  return (
    <ProShell
      className={`@container flex h-full max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      {/* Top Toolbar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--accent-soft)] text-[var(--accent)]">
            <ScanSearch size={13} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
              {title}
            </h3>
            <p className="truncate text-[10.5px] text-[var(--muted)]">
              {subtitle}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {/* Compact Matrix Tally */}
          <div
            className="hidden items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-medium @[440px]:flex"
            aria-label={`${counts.verified} verified, ${counts.partial} partial, ${counts.conflict} conflicting citations`}
          >
            <span style={{ color: getStatusVisuals("verified").fg }}>
              {counts.verified}✓
            </span>
            <span className="text-[var(--muted-2)]">·</span>
            <span style={{ color: getStatusVisuals("partial").fg }}>
              {counts.partial}~
            </span>
            <span className="text-[var(--muted-2)]">·</span>
            <span style={{ color: getStatusVisuals("conflict").fg }}>
              {counts.conflict}!
            </span>
          </div>

          {/* Verify All Claims Switch */}
          <button
            type="button"
            role="switch"
            aria-checked={isVerifyAll}
            disabled={disabled}
            onClick={() => setIsVerifyAll((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-medium transition-colors ${
              isVerifyAll
                ? "border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-2)] hover:border-[var(--border-hi)]"
            } disabled:cursor-not-allowed`}
          >
            <ShieldCheck size={12} aria-hidden="true" />
            <span>Verify All</span>
            <span
              className={`inline-block h-1.5 w-1.5 rounded-full ${
                isVerifyAll ? "bg-[var(--accent)]" : "bg-[var(--muted-2)]"
              }`}
              aria-hidden="true"
            />
          </button>
        </div>
      </div>

      {/* Main Content Split (adapts via @container) */}
      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto @[600px]:grid-cols-[minmax(0,1.45fr)_minmax(210px,0.85fr)] @[600px]:overflow-hidden">
        {/* Left: Synthesized Brief + Grounding Lens */}
        <div className="flex min-h-0 flex-col gap-2.5 p-3 @[600px]:overflow-y-auto">
          {/* Brief Card */}
          <div
            className="relative rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/45 p-3"
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setLockedId(null);
              }
            }}
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--muted)]">
                AI Synthesized Brief
              </span>
              <AnimatePresence mode="wait">
                {isVerifyAll ? (
                  <motion.span
                    key="scan-on"
                    initial={reduced ? { opacity: 1 } : { opacity: 0, y: -3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, y: 3 }}
                    transition={snappy}
                    className="inline-flex items-center gap-1 text-[10px] font-medium text-[var(--accent)]"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                    Inline audit active
                  </motion.span>
                ) : (
                  <motion.span
                    key="scan-off"
                    initial={reduced ? { opacity: 1 } : { opacity: 0, y: -3 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, y: 3 }}
                    transition={snappy}
                    className="text-[10px] text-[var(--muted-2)]"
                  >
                    Hover or focus [1–{sources.length}]
                  </motion.span>
                )}
              </AnimatePresence>
            </div>

            <p className="text-[12.5px] leading-[1.68] text-[var(--fg-2)]">
              {segments.map((seg) => {
                const src = seg.citationId
                  ? sourceMap.get(seg.citationId)
                  : undefined;
                if (!src) {
                  return <span key={seg.id}>{seg.text}</span>;
                }
                const isSelected = activeId === src.id;
                const visuals = getStatusVisuals(src.status);
                const highlightClaim = isVerifyAll || isSelected;
                const isPinned = pinned.includes(src.id);

                return (
                  <span
                    key={seg.id}
                    className="inline"
                    onMouseEnter={() => {
                      if (!lockedId) handleActivate(src.id);
                    }}
                  >
                    <span
                      className="rounded px-0.5 transition-colors duration-150"
                      style={
                        highlightClaim
                          ? {
                              backgroundColor: visuals.bg,
                              color: "var(--fg)",
                              textDecorationLine:
                                src.status === "conflict"
                                  ? "underline"
                                  : isVerifyAll
                                    ? "underline"
                                    : "none",
                              textDecorationStyle:
                                src.status === "conflict" ? "wavy" : "solid",
                              textDecorationColor: visuals.border,
                              textUnderlineOffset: "3px",
                            }
                          : undefined
                      }
                    >
                      {seg.text}
                    </span>
                    <motion.button
                      type="button"
                      disabled={disabled}
                      onFocus={() => handleActivate(src.id)}
                      onClick={() => handleToggleLock(src.id)}
                      whileTap={reduced ? undefined : { scale: 0.92 }}
                      transition={snappy}
                      aria-label={`Inspect citation ${src.index}: ${src.title}, status ${visuals.label}, ${src.confidence}% confidence`}
                      aria-pressed={isSelected}
                      aria-controls={`${uid}-lens-panel`}
                      className="mx-0.5 inline-flex align-baseline items-center gap-0.5 rounded-md border px-1.5 py-0 font-mono text-[10.5px] font-semibold leading-[1.45] transition-colors disabled:cursor-not-allowed"
                      style={{
                        color: isSelected
                          ? "var(--accent-fg)"
                          : isVerifyAll
                            ? visuals.fg
                            : "var(--fg)",
                        backgroundColor: isSelected
                          ? src.status === "conflict"
                            ? "#e11d48"
                            : "var(--accent)"
                          : isVerifyAll
                            ? visuals.bg
                            : "var(--surface-3)",
                        borderColor: isSelected
                          ? "transparent"
                          : isVerifyAll
                            ? visuals.border
                            : "var(--border-hi)",
                      }}
                    >
                      <span>[{src.index}]</span>
                      {isPinned && (
                        <Pin
                          size={8}
                          className="opacity-85"
                          aria-hidden="true"
                        />
                      )}
                    </motion.button>
                  </span>
                );
              })}
            </p>
          </div>

          {/* Grounding Lens Popover / Card */}
          <div
            id={`${uid}-lens-panel`}
            ref={lensRef}
            aria-live="polite"
            className="min-h-0"
          >
            <AnimatePresence mode="wait">
              {activeSource ? (
                <motion.div
                  key={activeSource.id}
                  initial={
                    reduced ? { opacity: 1 } : { opacity: 0, y: 6, scale: 0.985 }
                  }
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={
                    reduced
                      ? { opacity: 0 }
                      : { opacity: 0, y: -4, scale: 0.985 }
                  }
                  transition={spring}
                  className="rounded-xl border border-[var(--border-hi)] bg-[var(--surface)] p-3 shadow-sm"
                >
                  {(() => {
                    const visuals = getStatusVisuals(activeSource.status);
                    const isPinned = pinned.includes(activeSource.id);
                    const isLocked = lockedId === activeSource.id;
                    const StatusIcon =
                      activeSource.status === "verified"
                        ? CheckCircle2
                        : activeSource.status === "partial"
                          ? HelpCircle
                          : AlertTriangle;

                    return (
                      <div className="flex flex-col gap-2">
                        {/* Source Meta Header */}
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className="inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold"
                                style={{
                                  color: visuals.fg,
                                  backgroundColor: visuals.bg,
                                  borderColor: visuals.border,
                                }}
                              >
                                <StatusIcon size={10} aria-hidden="true" />
                                [{activeSource.index}]{" "}
                                {activeSource.status === "conflict"
                                  ? "Conflict"
                                  : `${activeSource.confidence}% ${visuals.label}`}
                              </span>
                              <span className="truncate font-mono text-[10px] text-[var(--muted)]">
                                {activeSource.domain}
                              </span>
                              <span className="text-[10px] text-[var(--muted-2)]">
                                · {activeSource.publishedAt}
                              </span>
                              {isLocked && (
                                <span className="rounded bg-[var(--surface-3)] px-1 py-0.5 text-[9.5px] font-medium text-[var(--muted)]">
                                  Locked
                                </span>
                              )}
                            </div>
                            <h4 className="mt-1 truncate text-[12px] font-semibold text-[var(--fg)]">
                              {activeSource.title}
                            </h4>
                          </div>

                          <button
                            type="button"
                            disabled={disabled}
                            aria-pressed={isPinned}
                            onClick={() => handleTogglePin(activeSource.id)}
                            className={`inline-flex shrink-0 items-center gap-1 rounded-lg border px-2 py-1 text-[10.5px] font-medium transition-colors ${
                              isPinned
                                ? "border-[var(--accent)]/45 bg-[var(--accent-soft)] text-[var(--accent)]"
                                : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-2)] hover:border-[var(--border-hi)]"
                            } disabled:cursor-not-allowed`}
                          >
                            {isPinned ? (
                              <PinOff size={11} aria-hidden="true" />
                            ) : (
                              <Pin size={11} aria-hidden="true" />
                            )}
                            <span>{isPinned ? "Pinned" : "Pin to Rail"}</span>
                          </button>
                        </div>

                        {/* Confidence Meter */}
                        <div className="flex items-center gap-2">
                          <span className="shrink-0 text-[10px] font-medium text-[var(--muted)]">
                            Entailment
                          </span>
                          <div
                            className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--surface-3)]"
                            role="meter"
                            aria-label="Citation entailment confidence"
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={activeSource.confidence}
                          >
                            <motion.div
                              initial={reduced ? false : { width: 0 }}
                              animate={{
                                width: `${activeSource.confidence}%`,
                              }}
                              transition={spring}
                              className="h-full rounded-full"
                              style={{ backgroundColor: visuals.bar }}
                            />
                          </div>
                          <span
                            className="w-14 shrink-0 text-right font-mono text-[10.5px] font-semibold tabular-nums"
                            style={{ color: visuals.fg }}
                          >
                            {activeSource.status === "conflict"
                              ? "Conflict"
                              : `${activeSource.confidence}%`}
                          </span>
                        </div>

                        {/* Matched Excerpt */}
                        <blockquote className="rounded-lg border border-[var(--border)] bg-[var(--surface-2)]/70 px-2.5 py-2 text-[11.5px] leading-[1.55] text-[var(--muted)]">
                          <span>“{activeSource.excerptBefore}</span>
                          <mark
                            className="rounded px-1 py-0.5 font-medium"
                            style={{
                              backgroundColor: visuals.bg,
                              color: "var(--fg)",
                            }}
                          >
                            {activeSource.matchedSpan}
                          </mark>
                          <span>{activeSource.excerptAfter}”</span>
                        </blockquote>

                        {/* Conflict Diagnostic Note */}
                        {activeSource.conflictNote && (
                          <div
                            role="alert"
                            className="flex items-start gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px]"
                            style={{
                              backgroundColor: visuals.bg,
                              borderColor: visuals.border,
                              color: visuals.fg,
                            }}
                          >
                            <AlertTriangle
                              size={12}
                              className="mt-0.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{activeSource.conflictNote}</span>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                </motion.div>
              ) : (
                <motion.div
                  key="empty-lens"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-2)]/30 p-3 text-center text-[11.5px] text-[var(--muted)]"
                >
                  Hover or select an inline badge to inspect source grounding.
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Right / Bottom: Pinned Evidence Rail */}
        <aside
          aria-label="Pinned Evidence Rail"
          className="flex min-h-0 flex-col border-t border-[var(--border)] bg-[var(--surface-2)]/35 p-3 @[600px]:overflow-y-auto @[600px]:border-l @[600px]:border-t-0"
        >
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <BookmarkCheck
                size={12}
                className="text-[var(--accent)]"
                aria-hidden="true"
              />
              <span className="text-[10.5px] font-semibold uppercase tracking-wider text-[var(--fg-2)]">
                Evidence Rail
              </span>
            </div>
            <span className="rounded-full bg-[var(--surface-3)] px-1.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-[var(--muted)]">
              {pinnedSources.length}/{sources.length}
            </span>
          </div>

          {pinnedSources.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border)] px-3 py-4 text-center">
              <Pin
                size={14}
                className="mb-1 text-[var(--muted-2)]"
                aria-hidden="true"
              />
              <p className="text-[11px] text-[var(--muted)]">
                Pin any source from the lens to build a side-by-side audit trail.
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-1.5">
              <AnimatePresence initial={false}>
                {pinnedSources.map((src) => {
                  const visuals = getStatusVisuals(src.status);
                  const isActive = activeId === src.id;
                  return (
                    <motion.li
                      key={src.id}
                      layout={!reduced}
                      initial={
                        reduced ? { opacity: 1 } : { opacity: 0, scale: 0.96 }
                      }
                      animate={{ opacity: 1, scale: 1 }}
                      exit={
                        reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }
                      }
                      transition={spring}
                      className={`group rounded-xl border p-2 transition-colors ${
                        isActive
                          ? "border-[var(--border-hi)] bg-[var(--surface)]"
                          : "border-[var(--border)] bg-[var(--surface)]/65 hover:border-[var(--border-hi)]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <button
                          type="button"
                          disabled={disabled}
                          onClick={() => handleToggleLock(src.id)}
                          className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                        >
                          <span
                            className="shrink-0 rounded px-1 py-0.5 font-mono text-[9.5px] font-semibold"
                            style={{
                              color: visuals.fg,
                              backgroundColor: visuals.bg,
                            }}
                          >
                            [{src.index}]{" "}
                            {src.status === "conflict"
                              ? "Conflict"
                              : `${src.confidence}%`}
                          </span>
                          <span className="truncate text-[11px] font-medium text-[var(--fg)]">
                            {src.title}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={disabled}
                          aria-label={`Unpin citation ${src.index}`}
                          onClick={() => handleTogglePin(src.id)}
                          className="rounded p-0.5 text-[var(--muted)] transition-colors hover:bg-[var(--surface-3)] hover:text-[var(--fg)] disabled:cursor-not-allowed"
                        >
                          <X size={11} aria-hidden="true" />
                        </button>
                      </div>
                      <p className="mt-1 line-clamp-2 text-[10.5px] leading-snug text-[var(--muted)]">
                        “{src.matchedSpan}”
                      </p>
                      <div className="mt-1.5 flex items-center justify-between text-[9.5px] text-[var(--muted-2)]">
                        <span className="truncate font-mono">{src.domain}</span>
                        {src.url && (
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-0.5 text-[var(--muted)] hover:text-[var(--fg)]"
                            aria-label={`Open source ${src.index} in new tab`}
                          >
                            <span>Open</span>
                            <ExternalLink size={9} aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </motion.li>
                  );
                })}
              </AnimatePresence>
            </ul>
          )}
        </aside>
      </div>
    </ProShell>
  );
}
