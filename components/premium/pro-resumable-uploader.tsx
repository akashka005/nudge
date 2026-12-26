"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  CheckCircle2,
  FileArchive,
  FileCode2,
  FileSpreadsheet,
  Film,
  HardDriveUpload,
  Pause,
  Play,
  Plus,
  RotateCw,
  Trash2,
  UploadCloud,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useInViewActive,
  useProMotion,
} from "./_shared/motion";

export type ChunkStatus = "pending" | "uploading" | "complete" | "error";

export type UploadTransferStatus =
  | "uploading"
  | "paused"
  | "retrying"
  | "complete"
  | "error";

export interface UploadTransfer {
  id: string;
  name: string;
  sizeMb: number;
  mimeType: string;
  chunks: ChunkStatus[];
  chunkProgress: number;
  speedMbps: number;
  status: UploadTransferStatus;
  retryCountdownSec: number;
  retryAttempt: number;
}

export interface ProResumableUploaderProps {
  transfers?: UploadTransfer[];
  defaultTransfers?: UploadTransfer[];
  onTransfersChange?: (next: UploadTransfer[]) => void;
  onTransferComplete?: (transfer: UploadTransfer) => void;
  maxConcurrent?: number;
  title?: string;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

const CHUNK_COUNT = 8;

const INITIAL_TRANSFERS: UploadTransfer[] = [
  {
    id: "tx-telemetry",
    name: "telemetry-q4-rollup.parquet",
    sizeMb: 48.4,
    mimeType: "application/octet-stream",
    chunks: [
      "complete",
      "complete",
      "complete",
      "complete",
      "uploading",
      "pending",
      "pending",
      "pending",
    ],
    chunkProgress: 42,
    speedMbps: 18.6,
    status: "uploading",
    retryCountdownSec: 0,
    retryAttempt: 0,
  },
  {
    id: "tx-weights",
    name: "embeddings-v3-fp16.safetensors",
    sizeMb: 124.8,
    mimeType: "application/octet-stream",
    chunks: [
      "complete",
      "complete",
      "uploading",
      "pending",
      "pending",
      "pending",
      "pending",
      "pending",
    ],
    chunkProgress: 18,
    speedMbps: 24.2,
    status: "uploading",
    retryCountdownSec: 0,
    retryAttempt: 0,
  },
];

const SAMPLE_BUNDLE_FILES: readonly {
  name: string;
  sizeMb: number;
  mimeType: string;
  baseSpeed: number;
}[] = [
  {
    name: "design-assets-bundle.tar.zst",
    sizeMb: 64.2,
    mimeType: "application/zstd",
    baseSpeed: 21.4,
  },
  {
    name: "product-launch-4k.mov",
    sizeMb: 188.0,
    mimeType: "video/quicktime",
    baseSpeed: 28.5,
  },
  {
    name: "warehouse-events.duckdb",
    sizeMb: 39.6,
    mimeType: "application/octet-stream",
    baseSpeed: 16.8,
  },
  {
    name: "eval-traces-batch.jsonl",
    sizeMb: 26.4,
    mimeType: "application/json",
    baseSpeed: 19.2,
  },
];

function computeCompletionFraction(transfer: UploadTransfer): number {
  let completed = 0;
  for (const c of transfer.chunks) {
    if (c === "complete") completed += 1;
  }
  const activeBonus =
    transfer.status === "complete" ? 0 : transfer.chunkProgress / 100;
  return Math.min(1, (completed + activeBonus) / CHUNK_COUNT);
}

function formatEta(remainingMb: number, speedMbps: number): string {
  if (remainingMb <= 0.05) return "0s";
  if (speedMbps <= 0.1) return "—";
  const sec = Math.max(1, Math.ceil(remainingMb / speedMbps));
  if (sec < 60) return `${sec}s`;
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${mins}m ${rem}s`;
}

function getFileIcon(name: string) {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (/^(mov|mp4|webm|mkv)$/.test(ext)) return Film;
  if (/^(zst|zip|tar|gz)$/.test(ext)) return FileArchive;
  if (/^(parquet|csv|duckdb)$/.test(ext)) return FileSpreadsheet;
  return FileCode2;
}

export function ProResumableUploader({
  transfers: controlledTransfers,
  defaultTransfers = INITIAL_TRANSFERS,
  onTransfersChange,
  onTransferComplete,
  maxConcurrent = 3,
  title = "Chunked Resumable Uploader",
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProResumableUploaderProps) {
  const { snappy, reduced } = useProMotion();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const inView = useInViewActive(rootRef);

  const [transfers, setTransfers] = useControllable<UploadTransfer[]>(
    controlledTransfers,
    defaultTransfers,
    onTransfersChange,
  );
  const [networkDropped, setNetworkDropped] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const tickRef = useRef(0);
  const sampleIdxRef = useRef(0);
  const idCounterRef = useRef(10);
  const onCompleteRef = useRef(onTransferComplete);
  useEffect(() => {
    onCompleteRef.current = onTransferComplete;
  }, [onTransferComplete]);

  // Tick every 250ms while visible and ready; pauses cleanly when offscreen via useInViewActive
  useEffect(() => {
    if (!inView || state !== "ready" || disabled) return;

    const interval = setInterval(() => {
      tickRef.current += 1;
      const tick = tickRef.current;

      setTransfers((prev) => {
        let changed = false;
        let activeUploadingCount = 0;
        const newlyCompleted: UploadTransfer[] = [];

        const next = prev.map((tx, idx): UploadTransfer => {
          if (tx.status === "complete" || tx.status === "paused") {
            return tx;
          }

          if (tx.status === "retrying") {
            changed = true;
            // Decrement countdown every 4 ticks (1s)
            if (tick % 4 !== 0) return tx;
            const nextSec = tx.retryCountdownSec - 1;
            if (nextSec > 0) {
              return { ...tx, retryCountdownSec: nextSec };
            }
            // Countdown elapsed
            if (networkDropped) {
              const nextAttempt = tx.retryAttempt + 1;
              const backoff = Math.min(8, 2 * Math.pow(2, nextAttempt - 1));
              return {
                ...tx,
                retryAttempt: nextAttempt,
                retryCountdownSec: backoff,
              };
            }
            const healedChunks: ChunkStatus[] = tx.chunks.map((c) =>
              c === "error" ? "uploading" : c,
            );
            return {
              ...tx,
              chunks: healedChunks,
              status: "uploading",
              retryCountdownSec: 0,
              retryAttempt: 0,
            };
          }

          if (tx.status === "uploading") {
            if (networkDropped) {
              changed = true;
              const faultedChunks: ChunkStatus[] = tx.chunks.map((c) =>
                c === "uploading" ? "error" : c,
              );
              return {
                ...tx,
                chunks: faultedChunks,
                status: "retrying",
                retryCountdownSec: 2,
                retryAttempt: 1,
                speedMbps: 0,
              };
            }

            if (activeUploadingCount >= maxConcurrent) {
              return tx;
            }
            activeUploadingCount += 1;
            changed = true;

            // Deterministic smooth speed fluctuation
            const wave = Math.sin((tick + idx * 5) * 0.45) * 2.4;
            const baseSpeed = Math.max(8, Math.min(34, 16 + (idx % 3) * 5.2));
            const speedMbps = Number((baseSpeed + wave).toFixed(1));
            const mbPerChunk = tx.sizeMb / CHUNK_COUNT;
            // 250ms slice -> 0.25s * speedMbps / mbPerChunk * 100
            const deltaPct = Math.max(
              4,
              Math.min(36, ((speedMbps * 0.25) / Math.max(1, mbPerChunk)) * 100),
            );

            let activeIdx = tx.chunks.findIndex(
              (c) => c === "uploading" || c === "error",
            );
            const nextChunks: ChunkStatus[] = [...tx.chunks];
            if (activeIdx === -1) {
              activeIdx = nextChunks.findIndex((c) => c === "pending");
              if (activeIdx === -1) {
                const doneTx: UploadTransfer = {
                  ...tx,
                  status: "complete",
                  chunkProgress: 100,
                  speedMbps: 0,
                };
                newlyCompleted.push(doneTx);
                return doneTx;
              }
              nextChunks[activeIdx] = "uploading";
            } else {
              nextChunks[activeIdx] = "uploading";
            }

            const nextProg = tx.chunkProgress + deltaPct;
            if (nextProg >= 100) {
              nextChunks[activeIdx] = "complete";
              const nextPending = nextChunks.findIndex((c) => c === "pending");
              if (nextPending === -1) {
                const doneTx: UploadTransfer = {
                  ...tx,
                  chunks: nextChunks,
                  chunkProgress: 100,
                  speedMbps: 0,
                  status: "complete",
                };
                newlyCompleted.push(doneTx);
                return doneTx;
              }
              nextChunks[nextPending] = "uploading";
              return {
                ...tx,
                chunks: nextChunks,
                chunkProgress: Math.min(95, Math.round(nextProg - 100)),
                speedMbps,
              };
            }

            return {
              ...tx,
              chunks: nextChunks,
              chunkProgress: Math.round(nextProg),
              speedMbps,
            };
          }

          return tx;
        });

        if (newlyCompleted.length > 0) {
          queueMicrotask(() => {
            for (const done of newlyCompleted) {
              onCompleteRef.current?.(done);
            }
          });
        }

        return changed ? next : prev;
      });
    }, 250);

    return () => clearInterval(interval);
  }, [disabled, inView, maxConcurrent, networkDropped, setTransfers, state]);

  const queueFiles = useCallback(
    (specs: Array<{ name: string; sizeMb: number; mimeType: string }>) => {
      if (disabled || specs.length === 0) return;
      const additions: UploadTransfer[] = specs.map((spec) => {
        idCounterRef.current += 1;
        const firstStatus: ChunkStatus = networkDropped ? "error" : "uploading";
        const chunks: ChunkStatus[] = Array.from(
          { length: CHUNK_COUNT },
          (_, i) => (i === 0 ? firstStatus : "pending"),
        );
        return {
          id: `tx-${idCounterRef.current}`,
          name: spec.name,
          sizeMb: Number(Math.max(1.2, spec.sizeMb).toFixed(1)),
          mimeType: spec.mimeType,
          chunks,
          chunkProgress: 4,
          speedMbps: networkDropped ? 0 : 19.4,
          status: networkDropped ? "retrying" : "uploading",
          retryCountdownSec: networkDropped ? 2 : 0,
          retryAttempt: networkDropped ? 1 : 0,
        };
      });
      setTransfers((prev) => [...additions, ...prev].slice(0, 8));
    },
    [disabled, networkDropped, setTransfers],
  );

  const handleQueueSampleBundle = useCallback(() => {
    const first =
      SAMPLE_BUNDLE_FILES[sampleIdxRef.current % SAMPLE_BUNDLE_FILES.length];
    const second =
      SAMPLE_BUNDLE_FILES[
        (sampleIdxRef.current + 1) % SAMPLE_BUNDLE_FILES.length
      ];
    sampleIdxRef.current += 2;
    queueFiles([first, second]);
  }, [queueFiles]);

  const handleFileList = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const specs = Array.from(files)
        .slice(0, 4)
        .map((file) => ({
          name: file.name,
          sizeMb: Math.max(1.4, file.size / (1024 * 1024)),
          mimeType: file.type || "application/octet-stream",
        }));
      queueFiles(specs);
    },
    [queueFiles],
  );

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragOver(false);
      if (disabled) return;
      if (e.dataTransfer.files.length > 0) {
        handleFileList(e.dataTransfer.files);
      } else {
        handleQueueSampleBundle();
      }
    },
    [disabled, handleFileList, handleQueueSampleBundle],
  );

  const handleFileInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      handleFileList(e.target.files);
      e.target.value = "";
    },
    [handleFileList],
  );

  const handleToggleNetwork = useCallback(() => {
    if (disabled) return;
    const nextDropped = !networkDropped;
    setNetworkDropped(nextDropped);
    setTransfers((prev) =>
      prev.map((tx) => {
        if (nextDropped && tx.status === "uploading") {
          return {
            ...tx,
            chunks: tx.chunks.map((c) => (c === "uploading" ? "error" : c)),
            status: "retrying",
            retryCountdownSec: 2,
            retryAttempt: 1,
            speedMbps: 0,
          };
        }
        if (!nextDropped && (tx.status === "retrying" || tx.status === "error")) {
          return {
            ...tx,
            chunks: tx.chunks.map((c) => (c === "error" ? "uploading" : c)),
            status: "uploading",
            retryCountdownSec: 0,
            retryAttempt: 0,
            speedMbps: 20.5,
          };
        }
        return tx;
      }),
    );
  }, [disabled, networkDropped, setTransfers]);

  const handleTogglePause = useCallback(
    (id: string) => {
      if (disabled) return;
      setTransfers((prev) =>
        prev.map((tx) => {
          if (tx.id !== id) return tx;
          if (tx.status === "paused") {
            if (networkDropped) {
              return {
                ...tx,
                chunks: tx.chunks.map((c) => (c === "uploading" ? "error" : c)),
                status: "retrying",
                retryCountdownSec: 2,
                retryAttempt: 1,
              };
            }
            return { ...tx, status: "uploading", speedMbps: 19.2 };
          }
          if (tx.status === "uploading" || tx.status === "retrying") {
            return { ...tx, status: "paused", speedMbps: 0 };
          }
          return tx;
        }),
      );
    },
    [disabled, networkDropped, setTransfers],
  );

  const handleRetryNow = useCallback(
    (id: string) => {
      if (disabled) return;
      // Restore link so manual Retry Now visibly recovers the stalled chunk
      if (networkDropped) setNetworkDropped(false);
      setTransfers((prev) =>
        prev.map((tx) => {
          if (tx.id !== id && !networkDropped) return tx;
          if (tx.status !== "retrying" && tx.status !== "error") return tx;
          return {
            ...tx,
            chunks: tx.chunks.map((c) => (c === "error" ? "uploading" : c)),
            status: "uploading",
            retryCountdownSec: 0,
            retryAttempt: 0,
            speedMbps: 22.8,
          };
        }),
      );
    },
    [disabled, networkDropped, setTransfers],
  );

  const handleRestartTransfer = useCallback(
    (id: string) => {
      if (disabled) return;
      setTransfers((prev) =>
        prev.map((tx) =>
          tx.id === id
            ? {
                ...tx,
                chunks: Array.from({ length: CHUNK_COUNT }, (_, i) =>
                  i === 0 ? (networkDropped ? "error" : "uploading") : "pending",
                ),
                chunkProgress: 0,
                status: networkDropped ? "retrying" : "uploading",
                retryCountdownSec: networkDropped ? 2 : 0,
                retryAttempt: networkDropped ? 1 : 0,
                speedMbps: networkDropped ? 0 : 19.6,
              }
            : tx,
        ),
      );
    },
    [disabled, networkDropped, setTransfers],
  );

  const handleRemoveTransfer = useCallback(
    (id: string) => {
      if (disabled) return;
      setTransfers((prev) => prev.filter((tx) => tx.id !== id));
    },
    [disabled, setTransfers],
  );

  const summary = useMemo(() => {
    let totalSpeed = 0;
    let active = 0;
    let completed = 0;
    let totalMb = 0;
    let uploadedMb = 0;
    for (const tx of transfers) {
      totalMb += tx.sizeMb;
      uploadedMb += tx.sizeMb * computeCompletionFraction(tx);
      if (tx.status === "uploading") {
        totalSpeed += tx.speedMbps;
        active += 1;
      } else if (tx.status === "complete") {
        completed += 1;
      }
    }
    return { totalSpeed, active, completed, totalMb, uploadedMb };
  }, [transfers]);

  if (state !== "ready") {
    return (
      <ProShell className={className}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Negotiating multipart upload session"
              : state === "empty"
                ? "Upload queue is empty"
                : "Object storage gateway unreachable"
          }
          detail={
            state === "empty"
              ? "Drop local files or queue a sample bundle to start chunked transfers."
              : state === "error"
                ? "Presigned URL handshake failed. Retry to resume transfer slots."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  return (
    <div ref={rootRef} className={`w-full ${className}`}>
      <ProShell
        className={`@container flex flex-col ${disabled ? "pointer-events-none opacity-60" : ""}`}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/70 px-3.5 py-2.5">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
              <HardDriveUpload size={13} />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[12px] font-semibold tracking-tight text-[var(--fg)]">
                {title}
              </p>
              <p className="truncate font-mono text-[10px] tabular-nums text-[var(--muted)]">
                {summary.active > 0
                  ? `${summary.totalSpeed.toFixed(1)} MB/s · ${summary.uploadedMb.toFixed(1)}/${summary.totalMb.toFixed(1)} MB`
                  : `${summary.completed}/${transfers.length} complete · ${summary.totalMb.toFixed(1)} MB`}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-pressed={networkDropped}
            onClick={handleToggleNetwork}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold transition"
            style={
              networkDropped
                ? {
                    borderColor: "color-mix(in srgb, #ef4444 45%, transparent)",
                    background: "color-mix(in srgb, #ef4444 14%, transparent)",
                    color: "color-mix(in srgb, #ef4444 82%, var(--fg))",
                  }
                : {
                    borderColor: "var(--border)",
                    background: "var(--surface)",
                    color: "var(--muted)",
                  }
            }
          >
            {networkDropped ? <WifiOff size={11} /> : <Wifi size={11} />}
            <span>{networkDropped ? "Restore Link" : "Drop Network"}</span>
          </button>
        </div>

        {/* Dropzone */}
        <div className="p-3">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!disabled) setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={handleDrop}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed px-3 py-2.5 transition"
            style={{
              borderColor: isDragOver ? "var(--accent)" : "var(--border-hi)",
              background: isDragOver ? "var(--accent-soft)" : "var(--surface-2)",
            }}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]">
                <UploadCloud size={15} />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[11.5px] font-semibold text-[var(--fg)]">
                  Drop local files or browse
                </p>
                <p className="truncate text-[10px] text-[var(--muted)]">
                  8-part SHA-256 resumable chunks
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <input
                ref={fileInputRef}
                type="file"
                multiple
                onChange={handleFileInputChange}
                className="sr-only"
                aria-label="Choose local files to upload"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1 text-[10.5px] font-medium text-[var(--fg)] transition hover:border-[var(--border-hi)]"
              >
                Browse
              </button>
              <button
                type="button"
                onClick={handleQueueSampleBundle}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 py-1 text-[10.5px] font-semibold text-[var(--accent-fg)] transition hover:opacity-90"
              >
                <Plus size={11} />
                <span>Queue Sample Bundle</span>
              </button>
            </div>
          </div>

          {/* Transfer List */}
          <div
            className="mt-3 space-y-2"
            role="list"
            aria-label="Queued file transfers"
          >
            <AnimatePresence initial={false}>
              {transfers.map((tx) => {
                const Icon = getFileIcon(tx.name);
                const frac = computeCompletionFraction(tx);
                const pct = Math.round(frac * 100);
                const remainingMb = tx.sizeMb * (1 - frac);
                const completedChunks = tx.chunks.filter(
                  (c) => c === "complete",
                ).length;

                return (
                  <motion.div
                    key={tx.id}
                    layout={!reduced}
                    initial={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
                    transition={snappy}
                    role="listitem"
                    className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/70 p-2.5"
                  >
                    {/* Top row: file meta & controls */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)]"
                          style={{
                            color:
                              tx.status === "complete"
                                ? "color-mix(in srgb, #10b981 82%, var(--fg))"
                                : tx.status === "retrying"
                                  ? "color-mix(in srgb, #ef4444 82%, var(--fg))"
                                  : "var(--fg-2)",
                          }}
                        >
                          {tx.status === "complete" ? (
                            <CheckCircle2 size={14} />
                          ) : (
                            <Icon size={14} />
                          )}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-[11.5px] font-semibold text-[var(--fg)]">
                            {tx.name}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] tabular-nums text-[var(--muted)]">
                            <span>{tx.sizeMb.toFixed(1)} MB</span>
                            <span>
                              {completedChunks}/{CHUNK_COUNT} chunks
                            </span>
                            {tx.status === "uploading" && (
                              <span className="text-[var(--fg-2)]">
                                {tx.speedMbps.toFixed(1)} MB/s · ETA{" "}
                                {formatEta(remainingMb, tx.speedMbps)}
                              </span>
                            )}
                            {tx.status === "paused" && <span>Paused</span>}
                            {tx.status === "complete" && (
                              <span
                                style={{
                                  color:
                                    "color-mix(in srgb, #10b981 82%, var(--fg))",
                                }}
                              >
                                Verified · 100%
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        {tx.status === "complete" ? (
                          <button
                            type="button"
                            onClick={() => handleRestartTransfer(tx.id)}
                            aria-label={`Re-upload ${tx.name}`}
                            className="flex h-6 w-6 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] transition hover:text-[var(--fg)]"
                          >
                            <RotateCw size={11} />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleTogglePause(tx.id)}
                            aria-label={
                              tx.status === "paused"
                                ? `Resume ${tx.name}`
                                : `Pause ${tx.name}`
                            }
                            className="inline-flex h-6 items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 text-[10px] font-semibold text-[var(--fg)] transition hover:border-[var(--border-hi)]"
                          >
                            {tx.status === "paused" ? (
                              <>
                                <Play size={10} />
                                <span>Resume</span>
                              </>
                            ) : (
                              <>
                                <Pause size={10} />
                                <span>Pause</span>
                              </>
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemoveTransfer(tx.id)}
                          aria-label={`Remove ${tx.name}`}
                          className="flex h-6 w-6 items-center justify-center rounded-md border border-transparent text-[var(--muted)] transition hover:border-[var(--border)] hover:bg-[var(--surface)] hover:text-[var(--fg)]"
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>

                    {/* 8-Chunk Segmented Progress Strip */}
                    <div
                      role="progressbar"
                      aria-label={`${tx.name} upload progress`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={pct}
                      className="mt-2.5 grid grid-cols-8 gap-1"
                    >
                      {tx.chunks.map((chunkState, chunkIdx) => {
                        const isComplete = chunkState === "complete";
                        const isUploading = chunkState === "uploading";
                        const isError = chunkState === "error";
                        const fillWidth = isComplete
                          ? "100%"
                          : isUploading || isError
                            ? `${Math.max(12, tx.chunkProgress)}%`
                            : "0%";

                        return (
                          <div
                            key={`${tx.id}-c${chunkIdx}`}
                            title={`Chunk ${chunkIdx + 1}/${CHUNK_COUNT} · ${chunkState}`}
                            className="relative h-2 overflow-hidden rounded-sm bg-[var(--surface-3)]"
                          >
                            <div
                              className="h-full rounded-sm transition-[width,background-color] duration-200"
                              style={{
                                width: fillWidth,
                                background: isError
                                  ? "#ef4444"
                                  : isComplete
                                    ? tx.status === "complete"
                                      ? "#10b981"
                                      : "var(--accent)"
                                    : isUploading
                                      ? "color-mix(in srgb, var(--accent) 78%, var(--fg))"
                                      : "transparent",
                              }}
                            />
                          </div>
                        );
                      })}
                    </div>

                    {/* Backoff Retry Banner when Network Fault Active */}
                    <AnimatePresence initial={false}>
                      {tx.status === "retrying" && (
                        <motion.div
                          initial={
                            reduced ? { opacity: 0 } : { opacity: 0, height: 0 }
                          }
                          animate={{ opacity: 1, height: "auto" }}
                          exit={
                            reduced ? { opacity: 0 } : { opacity: 0, height: 0 }
                          }
                          transition={snappy}
                          role="alert"
                          className="mt-2 flex flex-wrap items-center justify-between gap-2 overflow-hidden rounded-lg border px-2.5 py-1.5 text-[10.5px]"
                          style={{
                            borderColor:
                              "color-mix(in srgb, #ef4444 35%, transparent)",
                            background:
                              "color-mix(in srgb, #ef4444 10%, transparent)",
                            color: "color-mix(in srgb, #ef4444 82%, var(--fg))",
                          }}
                        >
                          <span className="font-mono tabular-nums">
                            Chunk stalled (attempt #{tx.retryAttempt}) · Retrying
                            in {tx.retryCountdownSec}s…
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRetryNow(tx.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hi)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--fg)] transition hover:border-[var(--accent)]"
                          >
                            <RotateCw size={10} />
                            Retry Now
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {transfers.length === 0 && (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/40 px-4 py-6 text-center text-[11.5px] text-[var(--muted)]">
                No active transfers. Drop files above or click{" "}
                <span className="font-semibold text-[var(--fg)]">
                  Queue Sample Bundle
                </span>
                .
              </div>
            )}
          </div>
        </div>
      </ProShell>
    </div>
  );
}

export default ProResumableUploader;
