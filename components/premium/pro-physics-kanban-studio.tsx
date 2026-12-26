"use client";

import {
  useCallback,
  useId,
  useMemo,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Plus,
  Sparkles,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type KanbanColumnId = "backlog" | "in_progress" | "shipped";
export type KanbanPriority = "p0" | "p1" | "p2";

export interface KanbanCard {
  id: string;
  key: string;
  title: string;
  column: KanbanColumnId;
  priority: KanbanPriority;
  assignee: string;
  points: number;
  tag: string;
}

export interface ProPhysicsKanbanStudioProps {
  title?: string;
  cards?: KanbanCard[];
  defaultCards?: KanbanCard[];
  onCardsChange?: (cards: KanbanCard[]) => void;
  wipLimit?: number;
  priorityFilter?: KanbanPriority | "all";
  defaultPriorityFilter?: KanbanPriority | "all";
  onPriorityFilterChange?: (filter: KanbanPriority | "all") => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

export const DEFAULT_KANBAN_CARDS: KanbanCard[] = [
  {
    id: "c1",
    key: "ENG-101",
    title: "Edge rate-limit burst guard",
    column: "backlog",
    priority: "p0",
    assignee: "MK",
    points: 3,
    tag: "Edge",
  },
  {
    id: "c2",
    key: "ENG-102",
    title: "Telemetry Parquet exporter",
    column: "backlog",
    priority: "p1",
    assignee: "DL",
    points: 5,
    tag: "Data",
  },
  {
    id: "c3",
    key: "ENG-103",
    title: "Zero-downtime pg failover",
    column: "in_progress",
    priority: "p0",
    assignee: "PS",
    points: 5,
    tag: "Infra",
  },
  {
    id: "c4",
    key: "ENG-104",
    title: "Streaming SSE backpressure",
    column: "in_progress",
    priority: "p1",
    assignee: "NR",
    points: 3,
    tag: "Core",
  },
  {
    id: "c5",
    key: "ENG-105",
    title: "OAuth PKCE token rotation",
    column: "shipped",
    priority: "p1",
    assignee: "AJ",
    points: 2,
    tag: "Auth",
  },
  {
    id: "c6",
    key: "ENG-106",
    title: "Dark mode token audit",
    column: "shipped",
    priority: "p2",
    assignee: "NR",
    points: 2,
    tag: "UI",
  },
];

const COLUMN_ORDER: KanbanColumnId[] = ["backlog", "in_progress", "shipped"];

const COLUMN_META: Record<
  KanbanColumnId,
  { label: string; shortLabel: string }
> = {
  backlog: { label: "Backlog", shortLabel: "Backlog" },
  in_progress: { label: "In Progress", shortLabel: "Active" },
  shipped: { label: "Shipped", shortLabel: "Shipped" },
};

const PRIORITY_META: Record<
  KanbanPriority,
  { label: string; hex: string }
> = {
  p0: { label: "P0", hex: "#e11d48" },
  p1: { label: "P1", hex: "#f59e0b" },
  p2: { label: "P2", hex: "#0ea5e9" },
};

const PRIORITY_FILTER_OPTIONS: Array<KanbanPriority | "all"> = [
  "all",
  "p0",
  "p1",
  "p2",
];

function getNextColumn(col: KanbanColumnId): KanbanColumnId {
  const idx = COLUMN_ORDER.indexOf(col);
  return COLUMN_ORDER[(idx + 1) % COLUMN_ORDER.length];
}

export function ProPhysicsKanbanStudio({
  title = "Physics Kanban Studio",
  cards,
  defaultCards = DEFAULT_KANBAN_CARDS,
  onCardsChange,
  wipLimit = 2,
  priorityFilter,
  defaultPriorityFilter = "all",
  onPriorityFilterChange,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProPhysicsKanbanStudioProps) {
  const uid = useId();
  const { spring, snappy, reduced } = useProMotion();

  const [items, setItems] = useControllable<KanbanCard[]>(
    cards,
    defaultCards,
    onCardsChange,
  );

  const [activeFilter, setActiveFilter] = useControllable<
    KanbanPriority | "all"
  >(priorityFilter, defaultPriorityFilter, onPriorityFilterChange);

  const [draftTitle, setDraftTitle] = useState("");
  const [draftPriority, setDraftPriority] = useState<KanbanPriority>("p1");
  const [nextSeq, setNextSeq] = useState(107);
  const [lastMovedId, setLastMovedId] = useState<string | null>(null);

  const moveCardToColumn = useCallback(
    (cardId: string, targetColumn: KanbanColumnId) => {
      if (disabled) return;
      setItems((prev) =>
        prev.map((c) =>
          c.id === cardId ? { ...c, column: targetColumn } : c,
        ),
      );
      setLastMovedId(cardId);
    },
    [disabled, setItems],
  );

  const stepCard = useCallback(
    (card: KanbanCard, direction: -1 | 1) => {
      const idx = COLUMN_ORDER.indexOf(card.column);
      const nextIdx = idx + direction;
      if (nextIdx < 0 || nextIdx >= COLUMN_ORDER.length) return;
      moveCardToColumn(card.id, COLUMN_ORDER[nextIdx]);
    },
    [moveCardToColumn],
  );

  const advanceCard = useCallback(
    (card: KanbanCard) => {
      moveCardToColumn(card.id, getNextColumn(card.column));
    },
    [moveCardToColumn],
  );

  const handleQuickAdd = useCallback(
    (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      if (disabled) return;
      const trimmed = draftTitle.trim();
      if (!trimmed) return;
      const newCard: KanbanCard = {
        id: `task-${nextSeq}`,
        key: `ENG-${nextSeq}`,
        title: trimmed,
        column: "backlog",
        priority: draftPriority,
        assignee: "YO",
        points: draftPriority === "p0" ? 5 : draftPriority === "p1" ? 3 : 2,
        tag: "Sprint",
      };
      setItems((prev) => [newCard, ...prev]);
      setNextSeq((n) => n + 1);
      setDraftTitle("");
      setLastMovedId(newCard.id);
      if (activeFilter !== "all" && activeFilter !== draftPriority) {
        setActiveFilter("all");
      }
    },
    [
      activeFilter,
      disabled,
      draftPriority,
      draftTitle,
      nextSeq,
      setActiveFilter,
      setItems,
    ],
  );

  const cycleDraftPriority = useCallback(() => {
    setDraftPriority((prev) =>
      prev === "p0" ? "p1" : prev === "p1" ? "p2" : "p0",
    );
  }, []);

  const handleCardKeyDown = useCallback(
    (e: KeyboardEvent<HTMLElement>, card: KanbanCard) => {
      if (disabled) return;
      if (e.key === "ArrowLeft" || e.key === "[") {
        e.preventDefault();
        stepCard(card, -1);
      } else if (e.key === "ArrowRight" || e.key === "]") {
        e.preventDefault();
        stepCard(card, 1);
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        advanceCard(card);
      }
    },
    [advanceCard, disabled, stepCard],
  );

  const inProgressAll = useMemo(
    () => items.filter((c) => c.column === "in_progress"),
    [items],
  );
  const wipCount = inProgressAll.length;
  const isWipBreached = wipCount > wipLimit;

  const handleShipOldestWip = useCallback(() => {
    if (disabled) return;
    const oldest = inProgressAll[inProgressAll.length - 1];
    if (oldest) moveCardToColumn(oldest.id, "shipped");
  }, [disabled, inProgressAll, moveCardToColumn]);

  const filteredCards = useMemo(() => {
    if (activeFilter === "all") return items;
    return items.filter((c) => c.priority === activeFilter);
  }, [activeFilter, items]);

  const cardsByColumn = useMemo(() => {
    const map: Record<KanbanColumnId, KanbanCard[]> = {
      backlog: [],
      in_progress: [],
      shipped: [],
    };
    for (const c of filteredCards) {
      map[c.column].push(c);
    }
    return map;
  }, [filteredCards]);

  if (state !== "ready") {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state}
          title={
            state === "loading"
              ? "Hydrating sprint board…"
              : state === "error"
                ? "Kanban sync interrupted"
                : "No sprint cards found"
          }
          detail={
            state === "error"
              ? "Realtime board stream could not reconcile card states. Retry to sync."
              : state === "empty"
                ? "Create your first task below to start tracking WIP throughput."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  return (
    <ProShell
      className={`@container flex h-full min-h-[236px] max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      {/* Header + Priority Filter Pills */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-[var(--border)] bg-[var(--surface-2)]/75 px-2.5 py-1.5 @[480px]:px-3 @[480px]:py-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--accent-soft)] text-[var(--accent)]">
            <Columns3 size={13} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[11.5px] font-semibold tracking-tight text-[var(--fg)] @[480px]:text-[12px]">
              {title}
            </h3>
            <p className="hidden truncate font-mono text-[9.5px] text-[var(--muted)] @[480px]:block">
              Click card to advance · ←/→ or buttons to move · WIP cap {wipLimit}
            </p>
          </div>
        </div>

        {/* Priority Filter Pills */}
        <div
          role="radiogroup"
          aria-label="Filter cards by priority"
          className="inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0.5"
        >
          {PRIORITY_FILTER_OPTIONS.map((opt) => {
            const isSelected = activeFilter === opt;
            const count =
              opt === "all"
                ? items.length
                : items.filter((c) => c.priority === opt).length;
            return (
              <button
                key={opt}
                type="button"
                role="radio"
                aria-checked={isSelected}
                disabled={disabled}
                onClick={() => setActiveFilter(opt)}
                className={`relative rounded-md px-1.5 py-0.5 text-[9.5px] font-semibold transition-colors @[480px]:px-2 @[480px]:text-[10px] ${
                  isSelected
                    ? "text-[var(--fg)]"
                    : "text-[var(--muted)] hover:text-[var(--fg-2)]"
                } disabled:cursor-not-allowed`}
              >
                {isSelected && (
                  <motion.span
                    layoutId={`${uid}-priority-pill`}
                    transition={snappy}
                    className="pointer-events-none absolute inset-0 rounded-md border border-[var(--border-hi)] bg-[var(--surface-2)]"
                  />
                )}
                <span className="relative z-10 inline-flex items-center gap-1">
                  {opt !== "all" && (
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: PRIORITY_META[opt].hex }}
                    />
                  )}
                  <span>{opt === "all" ? "All" : PRIORITY_META[opt].label}</span>
                  <span className="hidden font-mono text-[9px] text-[var(--muted)] @[440px]:inline">
                    {count}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live WIP Limit Breach Warning Banner */}
      <AnimatePresence initial={false}>
        {isWipBreached && (
          <motion.div
            key="wip-alert"
            role="alert"
            initial={reduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={snappy}
            className="shrink-0 overflow-hidden border-b"
            style={{
              backgroundColor: "color-mix(in srgb, #e11d48 12%, var(--surface))",
              borderColor: "color-mix(in srgb, #e11d48 36%, transparent)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 text-[10.5px] @[480px]:px-3">
              <div
                className="flex min-w-0 items-center gap-1.5 font-medium"
                style={{ color: "color-mix(in srgb, #e11d48 76%, var(--fg))" }}
              >
                <motion.span
                  animate={
                    reduced ? undefined : { scale: [1, 1.2, 1], opacity: [1, 0.55, 1] }
                  }
                  transition={
                    reduced
                      ? undefined
                      : { duration: 1.2, repeat: Infinity, ease: "easeInOut" }
                  }
                  className="inline-flex shrink-0"
                >
                  <AlertTriangle size={12} aria-hidden="true" />
                </motion.span>
                <span className="truncate">
                  WIP limit exceeded ({wipCount}/{wipLimit}) in In Progress
                </span>
              </div>

              <button
                type="button"
                disabled={disabled}
                onClick={handleShipOldestWip}
                className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-hi)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-semibold text-[var(--fg)] transition hover:border-[var(--accent)] disabled:cursor-not-allowed"
              >
                <span>Ship oldest</span>
                <ArrowRight size={10} aria-hidden="true" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 3-Column Spring Physics Board */}
      <div className="min-h-0 flex-1 overflow-y-auto p-2 @[480px]:p-2.5">
        <LayoutGroup id={uid}>
          <div className="grid h-full grid-cols-3 gap-1.5 @[480px]:gap-2.5">
            {COLUMN_ORDER.map((colId) => {
              const colCards = cardsByColumn[colId];
              const isWipCol = colId === "in_progress";
              const colBreached = isWipCol && isWipBreached;

              return (
                <section
                  key={colId}
                  aria-label={`${COLUMN_META[colId].label} column, ${colCards.length} cards${isWipCol ? `, WIP limit ${wipLimit}` : ""}`}
                  style={
                    colBreached
                      ? {
                          borderColor:
                            "color-mix(in srgb, #e11d48 52%, transparent)",
                          backgroundColor:
                            "color-mix(in srgb, #e11d48 6%, var(--surface-2))",
                        }
                      : undefined
                  }
                  className={`relative flex min-w-0 flex-col rounded-xl border p-1.5 transition-colors @[480px]:p-2 ${
                    colBreached
                      ? ""
                      : "border-[var(--border)] bg-[var(--surface-2)]/55"
                  }`}
                >
                  {/* Subtle Pulsing Halo on WIP Breach */}
                  {colBreached && !reduced && (
                    <motion.div
                      aria-hidden="true"
                      animate={{ opacity: [0.22, 0.6, 0.22] }}
                      transition={{
                        duration: 1.5,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      className="pointer-events-none absolute inset-0 rounded-xl ring-2 ring-rose-500/60"
                    />
                  )}

                  {/* Column Header */}
                  <div className="mb-1.5 flex items-center justify-between gap-1 px-0.5">
                    <div className="flex min-w-0 items-center gap-1">
                      {colId === "shipped" && (
                        <CheckCircle2
                          size={11}
                          className="shrink-0 text-emerald-500"
                          aria-hidden="true"
                        />
                      )}
                      {colId === "in_progress" && (
                        <Sparkles
                          size={11}
                          className={
                            colBreached
                              ? "shrink-0 text-rose-500"
                              : "shrink-0 text-[var(--accent)]"
                          }
                          aria-hidden="true"
                        />
                      )}
                      <h4 className="truncate text-[10px] font-semibold text-[var(--fg)] @[460px]:text-[11px]">
                        <span className="hidden @[400px]:inline">
                          {COLUMN_META[colId].label}
                        </span>
                        <span className="@[400px]:hidden">
                          {COLUMN_META[colId].shortLabel}
                        </span>
                      </h4>
                    </div>

                    <span
                      className={`shrink-0 rounded-full px-1.5 py-0.25 font-mono text-[9px] font-semibold tabular-nums ${
                        colBreached
                          ? "bg-rose-500/20 text-rose-500"
                          : "border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)]"
                      }`}
                    >
                      {isWipCol
                        ? `${wipCount}/${wipLimit}`
                        : colCards.length}
                    </span>
                  </div>

                  {/* Cards Stack */}
                  <div className="flex flex-1 flex-col gap-1.5">
                    <AnimatePresence mode="popLayout" initial={false}>
                      {colCards.map((card) => {
                        const colIdx = COLUMN_ORDER.indexOf(card.column);
                        const canMoveLeft = colIdx > 0;
                        const canMoveRight = colIdx < COLUMN_ORDER.length - 1;
                        const pMeta = PRIORITY_META[card.priority];
                        const isRecent = lastMovedId === card.id;

                        return (
                          <motion.article
                            key={card.id}
                            layout
                            layoutId={`${uid}-card-${card.id}`}
                            initial={
                              reduced
                                ? { opacity: 1 }
                                : { opacity: 0, scale: 0.92 }
                            }
                            animate={{ opacity: 1, scale: 1 }}
                            exit={
                              reduced
                                ? { opacity: 0 }
                                : { opacity: 0, scale: 0.9 }
                            }
                            transition={spring}
                            tabIndex={disabled ? -1 : 0}
                            role="group"
                            aria-label={`${card.key}: ${card.title}, Priority ${pMeta.label}, in ${COLUMN_META[card.column].label}. Press Enter to advance, Left or Right arrow to move columns.`}
                            onClick={() => advanceCard(card)}
                            onKeyDown={(e) => handleCardKeyDown(e, card)}
                            className={`group relative flex flex-col gap-1 rounded-lg border bg-[var(--surface)] p-1.5 shadow-xs transition-colors @[480px]:p-2 ${
                              disabled
                                ? "cursor-not-allowed"
                                : "cursor-pointer hover:border-[var(--border-hi)]"
                            } ${
                              isRecent
                                ? "border-[var(--accent)]/55"
                                : "border-[var(--border)]"
                            }`}
                          >
                            {/* Top Meta Row */}
                            <div className="flex items-center justify-between gap-1">
                              <div className="flex min-w-0 items-center gap-1">
                                <span
                                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                                  style={{ backgroundColor: pMeta.hex }}
                                  title={`Priority ${pMeta.label}`}
                                />
                                <span className="truncate font-mono text-[9px] font-medium text-[var(--muted)]">
                                  {card.key}
                                </span>
                              </div>

                              <span
                                className="hidden rounded px-1 py-0.25 font-mono text-[8.5px] font-semibold @[460px]:inline"
                                style={{
                                  color: `color-mix(in srgb, ${pMeta.hex} 75%, var(--fg))`,
                                  backgroundColor: `color-mix(in srgb, ${pMeta.hex} 14%, transparent)`,
                                }}
                              >
                                {pMeta.label}
                              </span>
                            </div>

                            {/* Card Title */}
                            <p className="line-clamp-2 text-[10px] font-medium leading-snug text-[var(--fg)] @[480px]:text-[11px]">
                              {card.title}
                            </p>

                            {/* Footer Metadata + Quick-Move Buttons */}
                            <div className="mt-0.5 flex items-center justify-between gap-1 pt-0.5">
                              <div className="flex min-w-0 items-center gap-1">
                                <span className="hidden rounded bg-[var(--surface-2)] px-1 py-0.25 text-[8.5px] font-medium text-[var(--muted)] @[520px]:inline">
                                  {card.tag}
                                </span>
                                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] font-mono text-[8px] font-semibold text-[var(--fg-2)]">
                                  {card.assignee}
                                </span>
                              </div>

                              <div
                                className="flex items-center gap-0.5"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  disabled={disabled || !canMoveLeft}
                                  onClick={() => stepCard(card, -1)}
                                  aria-label={`Move ${card.key} left`}
                                  title="Move left (←)"
                                  className="flex h-5 w-5 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed disabled:opacity-30"
                                >
                                  <ChevronLeft size={11} aria-hidden="true" />
                                </button>
                                <button
                                  type="button"
                                  disabled={disabled || !canMoveRight}
                                  onClick={() => stepCard(card, 1)}
                                  aria-label={`Move ${card.key} right`}
                                  title="Move right (→)"
                                  className="flex h-5 w-5 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-2)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed disabled:opacity-30"
                                >
                                  <ChevronRight size={11} aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          </motion.article>
                        );
                      })}
                    </AnimatePresence>

                    {colCards.length === 0 && (
                      <div className="flex flex-1 min-h-[44px] items-center justify-center rounded-lg border border-dashed border-[var(--border)] px-2 text-center text-[9.5px] text-[var(--muted-2)]">
                        Empty
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </LayoutGroup>
      </div>

      {/* Inline Quick-Add Task Bar */}
      <form
        onSubmit={handleQuickAdd}
        className="flex shrink-0 items-center gap-1.5 border-t border-[var(--border)] bg-[var(--surface-2)]/70 px-2.5 py-1.5 @[480px]:px-3"
      >
        <button
          type="button"
          disabled={disabled}
          onClick={cycleDraftPriority}
          aria-label={`New task priority ${PRIORITY_META[draftPriority].label}, click to cycle`}
          title="Cycle priority"
          className="inline-flex h-6 shrink-0 items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 font-mono text-[9.5px] font-semibold text-[var(--fg)] transition hover:border-[var(--border-hi)] disabled:cursor-not-allowed"
        >
          <span
            className="h-1.5 w-1.5 rounded-full"
            style={{ backgroundColor: PRIORITY_META[draftPriority].hex }}
          />
          <span>{PRIORITY_META[draftPriority].label}</span>
        </button>

        <input
          type="text"
          value={draftTitle}
          disabled={disabled}
          onChange={(e) => setDraftTitle(e.target.value)}
          placeholder="Quick-add backlog task…"
          aria-label="Quick add task title"
          className="h-6 min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 text-[11px] text-[var(--fg)] placeholder:text-[var(--muted)] focus:border-[var(--accent)] disabled:cursor-not-allowed"
        />

        <button
          type="submit"
          disabled={disabled || draftTitle.trim().length === 0}
          className="inline-flex h-6 shrink-0 items-center gap-1 rounded-lg bg-[var(--accent)] px-2.5 text-[10.5px] font-semibold text-[var(--accent-fg)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45"
        >
          <Plus size={11} aria-hidden="true" />
          <span>Add</span>
        </button>
      </form>
    </ProShell>
  );
}

export default ProPhysicsKanbanStudio;
