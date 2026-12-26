"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  CalendarRange,
  Flame,
  GitCommitHorizontal,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type GanttTeam = "Core" | "Infra" | "Design" | "QA";

export interface GanttTask {
  id: string;
  title: string;
  owner: string;
  team: GanttTeam;
  startDay: number; // 0-indexed day within timeline
  durationDays: number; // >= 1
  progress: number; // 0..100
  dependsOn: string[];
}

export interface ProTimelineGanttSchedulerProps {
  title?: string;
  tasks?: GanttTask[];
  defaultTasks?: GanttTask[];
  onTasksChange?: (tasks: GanttTask[]) => void;
  totalDays?: number;
  todayDay?: number;
  criticalPathOnly?: boolean;
  defaultCriticalPathOnly?: boolean;
  onCriticalPathChange?: (enabled: boolean) => void;
  selectedTaskId?: string | null;
  defaultSelectedTaskId?: string | null;
  onSelectTask?: (taskId: string | null) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

export const DEFAULT_GANTT_TASKS: GanttTask[] = [
  {
    id: "spec",
    title: "API & Schema Spec",
    owner: "Maya",
    team: "Core",
    startDay: 0,
    durationDays: 3,
    progress: 100,
    dependsOn: [],
  },
  {
    id: "auth",
    title: "Edge Auth Gateway",
    owner: "Liam",
    team: "Infra",
    startDay: 3,
    durationDays: 4,
    progress: 72,
    dependsOn: ["spec"],
  },
  {
    id: "tokens",
    title: "UI Token System",
    owner: "Nora",
    team: "Design",
    startDay: 1,
    durationDays: 3,
    progress: 90,
    dependsOn: [],
  },
  {
    id: "sync",
    title: "Realtime Sync Engine",
    owner: "Devon",
    team: "Core",
    startDay: 7,
    durationDays: 4,
    progress: 35,
    dependsOn: ["auth", "tokens"],
  },
  {
    id: "chaos",
    title: "Load & Chaos Sign-off",
    owner: "Priya",
    team: "QA",
    startDay: 11,
    durationDays: 3,
    progress: 10,
    dependsOn: ["sync"],
  },
];

const TEAM_COLORS: Record<GanttTeam, string> = {
  Core: "#0ea5e9",
  Infra: "#f75001",
  Design: "#a855f7",
  QA: "#10b981",
};

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];
const ROW_HEIGHT = 38;

interface CpmResult {
  criticalTaskIds: Set<string>;
  criticalEdgeKeys: Set<string>;
  conflictEdgeKeys: Set<string>;
  slackById: Map<string, number>;
  projectFinishDay: number;
}

function computeCriticalPath(tasks: GanttTask[]): CpmResult {
  const byId = new Map<string, GanttTask>();
  for (const t of tasks) byId.set(t.id, t);

  const es = new Map<string, number>();
  const ef = new Map<string, number>();
  const dependents = new Map<string, string[]>();
  for (const t of tasks) dependents.set(t.id, []);
  for (const t of tasks) {
    for (const dep of t.dependsOn) {
      if (byId.has(dep)) dependents.get(dep)?.push(t.id);
    }
  }

  // Memoized earliest finish (respecting scheduled startDay as floor)
  const visiting = new Set<string>();
  const getEarliest = (id: string): { s: number; f: number } => {
    const cachedS = es.get(id);
    const cachedF = ef.get(id);
    if (cachedS !== undefined && cachedF !== undefined) {
      return { s: cachedS, f: cachedF };
    }
    const task = byId.get(id);
    if (!task || visiting.has(id)) return { s: 0, f: 0 };
    visiting.add(id);
    let earliestStart = task.startDay;
    for (const depId of task.dependsOn) {
      if (byId.has(depId)) {
        const depRes = getEarliest(depId);
        if (depRes.f > earliestStart) earliestStart = depRes.f;
      }
    }
    visiting.delete(id);
    const earliestFinish = earliestStart + task.durationDays;
    es.set(id, earliestStart);
    ef.set(id, earliestFinish);
    return { s: earliestStart, f: earliestFinish };
  };

  let projectFinish = 0;
  for (const t of tasks) {
    const res = getEarliest(t.id);
    if (res.f > projectFinish) projectFinish = res.f;
  }

  // Backward pass for latest finish / latest start
  const ls = new Map<string, number>();
  const lf = new Map<string, number>();
  const visitingBack = new Set<string>();
  const getLatest = (id: string): { s: number; f: number } => {
    const cachedS = ls.get(id);
    const cachedF = lf.get(id);
    if (cachedS !== undefined && cachedF !== undefined) {
      return { s: cachedS, f: cachedF };
    }
    const task = byId.get(id);
    if (!task || visitingBack.has(id)) {
      return { s: projectFinish, f: projectFinish };
    }
    visitingBack.add(id);
    const children = dependents.get(id) ?? [];
    let latestFinish = projectFinish;
    if (children.length > 0) {
      latestFinish = Math.min(...children.map((cid) => getLatest(cid).s));
    }
    visitingBack.delete(id);
    const latestStart = latestFinish - task.durationDays;
    ls.set(id, latestStart);
    lf.set(id, latestFinish);
    return { s: latestStart, f: latestFinish };
  };

  const criticalTaskIds = new Set<string>();
  const slackById = new Map<string, number>();
  for (const t of tasks) {
    const e = getEarliest(t.id);
    const l = getLatest(t.id);
    const slack = Math.max(0, l.s - e.s);
    slackById.set(t.id, slack);
    if (slack === 0) criticalTaskIds.add(t.id);
  }

  const criticalEdgeKeys = new Set<string>();
  const conflictEdgeKeys = new Set<string>();
  for (const t of tasks) {
    for (const depId of t.dependsOn) {
      const pred = byId.get(depId);
      if (!pred) continue;
      const key = `${depId}->${t.id}`;
      const predEnd = pred.startDay + pred.durationDays;
      if (t.startDay < predEnd) {
        conflictEdgeKeys.add(key);
      }
      if (criticalTaskIds.has(depId) && criticalTaskIds.has(t.id)) {
        const predEf = ef.get(depId) ?? predEnd;
        const curEs = es.get(t.id) ?? t.startDay;
        if (predEf === curEs) {
          criticalEdgeKeys.add(key);
        }
      }
    }
  }

  return {
    criticalTaskIds,
    criticalEdgeKeys,
    conflictEdgeKeys,
    slackById,
    projectFinishDay: projectFinish,
  };
}

interface DragGesture {
  taskId: string;
  mode: "move" | "resize-left" | "resize-right";
  pointerId: number;
  startClientX: number;
  origStartDay: number;
  origDuration: number;
}

export function ProTimelineGanttScheduler({
  title = "Release Dependency Scheduler",
  tasks,
  defaultTasks = DEFAULT_GANTT_TASKS,
  onTasksChange,
  totalDays = 14,
  todayDay = 3,
  criticalPathOnly,
  defaultCriticalPathOnly = false,
  onCriticalPathChange,
  selectedTaskId,
  defaultSelectedTaskId = null,
  onSelectTask,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProTimelineGanttSchedulerProps) {
  const uid = useId();
  const { snappy, reduced } = useProMotion();

  const gridRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<DragGesture | null>(null);

  const [items, setItems] = useControllable<GanttTask[]>(
    tasks,
    defaultTasks,
    onTasksChange,
  );
  const [highlightCritical, setHighlightCritical] = useControllable<boolean>(
    criticalPathOnly,
    defaultCriticalPathOnly,
    onCriticalPathChange,
  );
  const [activeTaskId, setActiveTaskId] = useControllable<string | null>(
    selectedTaskId,
    defaultSelectedTaskId,
    onSelectTask,
  );

  const [gridWidth, setGridWidth] = useState(320);
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [snapGuideDay, setSnapGuideDay] = useState<number | null>(null);

  // Measure timeline grid pixel width for crisp orthogonal SVG dependency routing
  useEffect(() => {
    const el = gridRef.current;
    if (!el) return;
    const update = () => {
      const next = Math.max(180, el.clientWidth);
      setGridWidth((prev) => (Math.abs(prev - next) >= 1 ? next : prev));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [state]);

  const cpm = useMemo(() => computeCriticalPath(items), [items]);

  const updateTask = useCallback(
    (taskId: string, updater: (t: GanttTask) => GanttTask) => {
      setItems((prev) =>
        prev.map((t) => (t.id === taskId ? updater(t) : t)),
      );
    },
    [setItems],
  );

  const handleAutoCascade = useCallback(() => {
    if (disabled) return;
    setItems((prev) => {
      const next = prev.map((t) => ({ ...t }));
      const byId = new Map(next.map((t) => [t.id, t]));
      // Multiple relaxation passes handle arbitrary DAG depth
      for (let pass = 0; pass < next.length; pass++) {
        for (const task of next) {
          let minStart = task.startDay;
          for (const depId of task.dependsOn) {
            const dep = byId.get(depId);
            if (dep) {
              const depEnd = dep.startDay + dep.durationDays;
              if (depEnd > minStart) minStart = depEnd;
            }
          }
          task.startDay = Math.min(
            Math.max(0, totalDays - task.durationDays),
            minStart,
          );
        }
      }
      return next;
    });
  }, [disabled, setItems, totalDays]);

  const handleReset = useCallback(() => {
    if (disabled) return;
    setItems(defaultTasks);
    setActiveTaskId(null);
  }, [defaultTasks, disabled, setActiveTaskId, setItems]);

  const startDrag = useCallback(
    (
      e: PointerEvent<HTMLElement>,
      task: GanttTask,
      mode: "move" | "resize-left" | "resize-right",
    ) => {
      if (disabled) return;
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        taskId: task.id,
        mode,
        pointerId: e.pointerId,
        startClientX: e.clientX,
        origStartDay: task.startDay,
        origDuration: task.durationDays,
      };
      setActiveTaskId(task.id);
      setDraggingTaskId(task.id);
      setSnapGuideDay(
        mode === "resize-right"
          ? task.startDay + task.durationDays
          : task.startDay,
      );
    },
    [disabled, setActiveTaskId],
  );

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      const dayWidth = gridWidth / totalDays;
      if (dayWidth <= 0) return;

      const deltaDays = Math.round((e.clientX - drag.startClientX) / dayWidth);

      if (drag.mode === "move") {
        const clampedStart = Math.max(
          0,
          Math.min(totalDays - drag.origDuration, drag.origStartDay + deltaDays),
        );
        setSnapGuideDay(clampedStart);
        updateTask(drag.taskId, (t) =>
          t.startDay === clampedStart ? t : { ...t, startDay: clampedStart },
        );
      } else if (drag.mode === "resize-left") {
        const origEnd = drag.origStartDay + drag.origDuration;
        const clampedStart = Math.max(
          0,
          Math.min(origEnd - 1, drag.origStartDay + deltaDays),
        );
        const nextDur = origEnd - clampedStart;
        setSnapGuideDay(clampedStart);
        updateTask(drag.taskId, (t) =>
          t.startDay === clampedStart && t.durationDays === nextDur
            ? t
            : { ...t, startDay: clampedStart, durationDays: nextDur },
        );
      } else if (drag.mode === "resize-right") {
        const maxDur = totalDays - drag.origStartDay;
        const nextDur = Math.max(1, Math.min(maxDur, drag.origDuration + deltaDays));
        setSnapGuideDay(drag.origStartDay + nextDur);
        updateTask(drag.taskId, (t) =>
          t.durationDays === nextDur ? t : { ...t, durationDays: nextDur },
        );
      }
    },
    [gridWidth, totalDays, updateTask],
  );

  const finishDrag = useCallback((e: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setDraggingTaskId(null);
    setSnapGuideDay(null);
  }, []);

  const handleTaskKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>, task: GanttTask) => {
      if (disabled) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const delta = e.key === "ArrowRight" ? 1 : -1;
        if (e.shiftKey) {
          // Shift + Arrow resizes duration
          const maxDur = totalDays - task.startDay;
          const nextDur = Math.max(1, Math.min(maxDur, task.durationDays + delta));
          updateTask(task.id, (t) => ({ ...t, durationDays: nextDur }));
        } else {
          // Arrow nudges scheduled day
          const nextStart = Math.max(
            0,
            Math.min(totalDays - task.durationDays, task.startDay + delta),
          );
          updateTask(task.id, (t) => ({ ...t, startDay: nextStart }));
        }
        setActiveTaskId(task.id);
      } else if (e.key === "Home") {
        e.preventDefault();
        updateTask(task.id, (t) => ({ ...t, startDay: 0 }));
      } else if (e.key === "End") {
        e.preventDefault();
        updateTask(task.id, (t) => ({
          ...t,
          startDay: Math.max(0, totalDays - t.durationDays),
        }));
      }
    },
    [disabled, setActiveTaskId, totalDays, updateTask],
  );

  // Compute orthogonal SVG dependency paths dynamically from live task coords
  const dependencyPaths = useMemo(() => {
    const dayW = gridWidth / totalDays;
    const rowIndexById = new Map(items.map((t, idx) => [t.id, idx]));
    const taskById = new Map(items.map((t) => [t.id, t]));

    const paths: Array<{
      key: string;
      d: string;
      isCritical: boolean;
      isConflict: boolean;
    }> = [];

    for (const target of items) {
      const targetRow = rowIndexById.get(target.id);
      if (targetRow === undefined) continue;
      for (const depId of target.dependsOn) {
        const source = taskById.get(depId);
        const sourceRow = rowIndexById.get(depId);
        if (!source || sourceRow === undefined) continue;

        const key = `${depId}->${target.id}`;
        const x1 = (source.startDay + source.durationDays) * dayW;
        const y1 = sourceRow * ROW_HEIGHT + ROW_HEIGHT * 0.5;
        const x2 = target.startDay * dayW;
        const y2 = targetRow * ROW_HEIGHT + ROW_HEIGHT * 0.5;

        const stub = Math.min(10, dayW * 0.36);
        let d: string;

        if (x2 >= x1 + stub * 1.4) {
          // Clean orthogonal 2-bend elbow
          const midX = x1 + (x2 - x1) * 0.5;
          d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} H ${midX.toFixed(1)} V ${y2.toFixed(1)} H ${(x2 - 2).toFixed(1)}`;
        } else {
          // Compact S-route wrapping cleanly between rows when tight or overlapping
          const exitX = Math.min(gridWidth - 4, x1 + stub);
          const entryX = Math.max(4, x2 - stub);
          const midY =
            sourceRow < targetRow
              ? (sourceRow + 1) * ROW_HEIGHT - 2
              : sourceRow * ROW_HEIGHT + 2;
          d = `M ${x1.toFixed(1)} ${y1.toFixed(1)} H ${exitX.toFixed(1)} V ${midY.toFixed(1)} H ${entryX.toFixed(1)} V ${y2.toFixed(1)} H ${(x2 - 2).toFixed(1)}`;
        }

        paths.push({
          key,
          d,
          isCritical: cpm.criticalEdgeKeys.has(key),
          isConflict: cpm.conflictEdgeKeys.has(key),
        });
      }
    }
    return paths;
  }, [cpm.conflictEdgeKeys, cpm.criticalEdgeKeys, gridWidth, items, totalDays]);

  if (state !== "ready" || items.length === 0) {
    return (
      <ProShell className={`h-full max-w-full ${className}`}>
        <ProStateView
          kind={state === "ready" ? "empty" : state}
          title={
            state === "loading"
              ? "Building dependency schedule…"
              : state === "error"
                ? "Schedule sync failed"
                : "No scheduled tasks"
          }
          detail={
            state === "error"
              ? "Milestone dependencies could not be reconciled. Retry to reload timeline."
              : state === "empty"
                ? "Add tasks with start days and durations to populate the Gantt timeline."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const conflictCount = cpm.conflictEdgeKeys.size;
  const isDirty = items.some((t, i) => {
    const def = defaultTasks[i];
    return (
      !def ||
      def.startDay !== t.startDay ||
      def.durationDays !== t.durationDays
    );
  });

  const activeTask = activeTaskId
    ? (items.find((t) => t.id === activeTaskId) ?? null)
    : null;

  const timelineHeight = items.length * ROW_HEIGHT;
  const markerBaseId = uid.replace(/:/g, "");

  return (
    <ProShell
      className={`@container flex h-full min-h-[236px] max-w-full flex-col ${
        disabled ? "opacity-60" : ""
      } ${className}`}
    >
      {/* Header Bar */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-1.5 border-b border-[var(--border)] bg-[var(--surface-2)]/75 px-2.5 py-1.5 @[480px]:px-3 @[480px]:py-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--accent-soft)] text-[var(--accent)]">
            <CalendarRange size={13} aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[11.5px] font-semibold tracking-tight text-[var(--fg)] @[480px]:text-[12px]">
              {title}
            </h3>
            <p className="hidden truncate font-mono text-[9.5px] text-[var(--muted)] @[460px]:block">
              {totalDays}d sprint · Finish D{cpm.projectFinishDay} · Drag bars or edges, ←/→ nudge
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {conflictCount > 0 && (
            <button
              type="button"
              disabled={disabled}
              onClick={handleAutoCascade}
              className="inline-flex h-6 items-center gap-1 rounded-lg border px-2 text-[10px] font-semibold transition hover:brightness-110 disabled:cursor-not-allowed"
              style={{
                color: "color-mix(in srgb, #e11d48 75%, var(--fg))",
                backgroundColor: "color-mix(in srgb, #e11d48 14%, transparent)",
                borderColor: "color-mix(in srgb, #e11d48 40%, transparent)",
              }}
              title="Auto-shift dependent tasks after predecessors"
            >
              <AlertTriangle size={10} aria-hidden="true" />
              <span>Fix {conflictCount}</span>
            </button>
          )}

          <button
            type="button"
            aria-pressed={highlightCritical}
            disabled={disabled}
            onClick={() => setHighlightCritical((prev) => !prev)}
            className={`inline-flex h-6 items-center gap-1 rounded-lg border px-2 text-[10px] font-medium transition-colors ${
              highlightCritical
                ? "border-[var(--accent)]/50 bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-2)] hover:border-[var(--border-hi)]"
            } disabled:cursor-not-allowed`}
          >
            <Flame size={11} aria-hidden="true" />
            <span>Critical Path</span>
          </button>

          {isDirty && (
            <button
              type="button"
              disabled={disabled}
              onClick={handleReset}
              aria-label="Reset timeline schedule"
              title="Reset schedule"
              className="flex h-6 w-6 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] transition hover:border-[var(--border-hi)] hover:text-[var(--fg)] disabled:cursor-not-allowed"
            >
              <RotateCcw size={11} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Timeline Body */}
      <div className="flex min-h-0 flex-1 flex-col overflow-x-auto overflow-y-auto">
        <div className="flex min-w-[336px] flex-1 flex-col">
          {/* Day Scale Header */}
          <div className="flex shrink-0 border-b border-[var(--border)] bg-[var(--surface-2)]/40">
            <div className="flex w-[98px] shrink-0 items-center border-r border-[var(--border)] px-2 py-1 text-[9.5px] font-semibold uppercase tracking-wider text-[var(--muted)] @[480px]:w-[146px] @[640px]:w-[178px]">
              Task
            </div>
            <div
              className="grid flex-1"
              style={{
                gridTemplateColumns: `repeat(${totalDays}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: totalDays }).map((_, dayIdx) => {
                const isWeekend = dayIdx % 7 === 5 || dayIdx % 7 === 6;
                const isToday = dayIdx === todayDay;
                const isSnapped = snapGuideDay === dayIdx;
                return (
                  <div
                    key={dayIdx}
                    className={`flex flex-col items-center justify-center border-r border-[var(--border)]/60 py-1 font-mono text-[8.5px] leading-tight last:border-r-0 ${
                      isSnapped
                        ? "bg-[var(--accent-soft)] font-bold text-[var(--accent)]"
                        : isToday
                          ? "bg-[var(--accent-soft)]/50 font-semibold text-[var(--accent)]"
                          : isWeekend
                            ? "bg-[var(--surface-3)]/45 text-[var(--muted-2)]"
                            : "text-[var(--muted)]"
                    }`}
                  >
                    <span className="hidden @[440px]:inline">
                      {WEEKDAYS[dayIdx % 7]}
                    </span>
                    <span>D{dayIdx + 1}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rows + SVG Orthogonal Arrows */}
          <div className="flex flex-1">
            {/* Left Task Labels */}
            <div className="w-[98px] shrink-0 border-r border-[var(--border)] bg-[var(--surface)] @[480px]:w-[146px] @[640px]:w-[178px]">
              {items.map((task) => {
                const isCritical = cpm.criticalTaskIds.has(task.id);
                const isSelected = activeTaskId === task.id;
                const dimmed = highlightCritical && !isCritical;
                return (
                  <button
                    key={task.id}
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      setActiveTaskId((prev) =>
                        prev === task.id ? null : task.id,
                      )
                    }
                    style={{ height: ROW_HEIGHT }}
                    className={`flex w-full items-center gap-1.5 border-b border-[var(--border)]/60 px-2 text-left transition-colors last:border-b-0 ${
                      isSelected
                        ? "bg-[var(--surface-2)]"
                        : "hover:bg-[var(--surface-2)]/50"
                    } ${dimmed ? "opacity-45" : "opacity-100"}`}
                  >
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{
                        backgroundColor:
                          highlightCritical && isCritical
                            ? "var(--accent)"
                            : TEAM_COLORS[task.team],
                      }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[10.5px] font-medium text-[var(--fg)] @[480px]:text-[11px]">
                        {task.title}
                      </p>
                      <p className="hidden truncate font-mono text-[9px] text-[var(--muted)] @[480px]:block">
                        {task.owner} · D{task.startDay + 1}–D
                        {task.startDay + task.durationDays}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Right 14-Day Interactive Grid */}
            <div
              ref={gridRef}
              className="relative flex-1 select-none"
              style={{ height: timelineHeight }}
            >
              {/* Vertical Day Columns & Weekend Shading */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 grid"
                style={{
                  gridTemplateColumns: `repeat(${totalDays}, minmax(0, 1fr))`,
                }}
              >
                {Array.from({ length: totalDays }).map((_, dayIdx) => {
                  const isWeekend = dayIdx % 7 === 5 || dayIdx % 7 === 6;
                  const isSnap = snapGuideDay === dayIdx;
                  return (
                    <div
                      key={dayIdx}
                      className={`h-full border-r border-[var(--border)]/45 last:border-r-0 ${
                        isSnap
                          ? "bg-[var(--accent-soft)]/55"
                          : isWeekend
                            ? "bg-[var(--surface-3)]/30"
                            : ""
                      }`}
                    />
                  );
                })}
              </div>

              {/* Horizontal Row Dividers */}
              <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                {items.map((t, idx) => (
                  <div
                    key={t.id}
                    style={{ top: (idx + 1) * ROW_HEIGHT }}
                    className="absolute inset-x-0 border-b border-[var(--border)]/50"
                  />
                ))}
              </div>

              {/* Today Marker Line */}
              <div
                aria-hidden="true"
                style={{
                  left: `${((todayDay + 0.5) / totalDays) * 100}%`,
                }}
                className="pointer-events-none absolute bottom-0 top-0 z-10 w-px bg-[var(--accent)]/60"
              />

              {/* Live SVG Orthogonal Dependency Arrows */}
              <svg
                aria-hidden="true"
                width={gridWidth}
                height={timelineHeight}
                viewBox={`0 0 ${gridWidth} ${timelineHeight}`}
                className="pointer-events-none absolute inset-0 z-20 overflow-visible"
              >
                <defs>
                  <marker
                    id={`${markerBaseId}-arrow-base`}
                    viewBox="0 0 8 8"
                    refX="6.5"
                    refY="4"
                    markerWidth="5.5"
                    markerHeight="5.5"
                    orient="auto"
                  >
                    <path d="M 0 1 L 7 4 L 0 7 z" fill="var(--muted)" />
                  </marker>
                  <marker
                    id={`${markerBaseId}-arrow-crit`}
                    viewBox="0 0 8 8"
                    refX="6.5"
                    refY="4"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto"
                  >
                    <path d="M 0 1 L 7 4 L 0 7 z" fill="var(--accent)" />
                  </marker>
                  <marker
                    id={`${markerBaseId}-arrow-err`}
                    viewBox="0 0 8 8"
                    refX="6.5"
                    refY="4"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto"
                  >
                    <path d="M 0 1 L 7 4 L 0 7 z" fill="#e11d48" />
                  </marker>
                </defs>

                {dependencyPaths.map((edge) => {
                  const emphasizeCritical = highlightCritical && edge.isCritical;
                  const dimmed =
                    highlightCritical && !edge.isCritical && !edge.isConflict;
                  const stroke = edge.isConflict
                    ? "#e11d48"
                    : emphasizeCritical
                      ? "var(--accent)"
                      : "var(--muted)";
                  const markerId = edge.isConflict
                    ? `${markerBaseId}-arrow-err`
                    : emphasizeCritical
                      ? `${markerBaseId}-arrow-crit`
                      : `${markerBaseId}-arrow-base`;

                  return (
                    <path
                      key={edge.key}
                      d={edge.d}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={
                        edge.isConflict || emphasizeCritical ? 1.85 : 1.25
                      }
                      strokeOpacity={dimmed ? 0.2 : 0.85}
                      strokeDasharray={edge.isConflict ? "3 2.5" : undefined}
                      strokeLinejoin="round"
                      markerEnd={`url(#${markerId})`}
                    />
                  );
                })}
              </svg>

              {/* Draggable & Resizable Task Bars */}
              {items.map((task, rowIdx) => {
                const isCritical = cpm.criticalTaskIds.has(task.id);
                const isDragging = draggingTaskId === task.id;
                const isSelected = activeTaskId === task.id;
                const dimmed = highlightCritical && !isCritical;
                const slack = cpm.slackById.get(task.id) ?? 0;

                const leftPct = (task.startDay / totalDays) * 100;
                const widthPct = (task.durationDays / totalDays) * 100;
                const accentHex =
                  highlightCritical && isCritical
                    ? "#f75001"
                    : TEAM_COLORS[task.team];

                return (
                  <motion.div
                    key={task.id}
                    role="slider"
                    tabIndex={disabled ? -1 : 0}
                    aria-label={`${task.title}, Day ${task.startDay + 1} to Day ${task.startDay + task.durationDays}, duration ${task.durationDays} days${isCritical ? ", on critical path" : `, ${slack} days slack`}. Press Left or Right arrow to move, Shift plus Arrow to resize.`}
                    aria-valuemin={1}
                    aria-valuemax={totalDays}
                    aria-valuenow={task.startDay + 1}
                    aria-valuetext={`Day ${task.startDay + 1} for ${task.durationDays} days`}
                    animate={{
                      left: `${leftPct}%`,
                      width: `${widthPct}%`,
                      opacity: dimmed ? 0.35 : 1,
                    }}
                    transition={
                      isDragging || reduced ? { duration: 0.01 } : snappy
                    }
                    onPointerDown={(e) => startDrag(e, task, "move")}
                    onPointerMove={handlePointerMove}
                    onPointerUp={finishDrag}
                    onPointerCancel={finishDrag}
                    onKeyDown={(e) => handleTaskKeyDown(e, task)}
                    style={{
                      top: rowIdx * ROW_HEIGHT + 7,
                      height: ROW_HEIGHT - 14,
                      backgroundColor: `color-mix(in srgb, ${accentHex} ${
                        highlightCritical && isCritical ? 24 : 18
                      }%, var(--surface-2))`,
                      borderColor:
                        isDragging || isSelected || (highlightCritical && isCritical)
                          ? accentHex
                          : `color-mix(in srgb, ${accentHex} 52%, var(--border))`,
                    }}
                    className={`group absolute z-30 flex touch-none items-center overflow-hidden rounded-lg border transition-shadow ${
                      disabled ? "cursor-not-allowed" : "cursor-grab active:cursor-grabbing"
                    } ${
                      isDragging
                        ? "z-40 shadow-md ring-2 ring-[var(--accent)]/40"
                        : isSelected
                          ? "ring-1 ring-[var(--accent)]/60"
                          : ""
                    }`}
                  >
                    {/* Progress Fill */}
                    <div
                      aria-hidden="true"
                      style={{
                        width: `${task.progress}%`,
                        backgroundColor: `color-mix(in srgb, ${accentHex} 28%, transparent)`,
                      }}
                      className="pointer-events-none absolute inset-y-0 left-0"
                    />

                    {/* Left Resize Handle */}
                    <div
                      role="presentation"
                      onPointerDown={(e) => startDrag(e, task, "resize-left")}
                      onPointerMove={handlePointerMove}
                      onPointerUp={finishDrag}
                      onPointerCancel={finishDrag}
                      title="Drag to resize start day"
                      className="relative z-20 flex h-full w-2.5 shrink-0 cursor-ew-resize items-center justify-center hover:bg-white/15"
                    >
                      <span className="h-2.5 w-0.5 rounded-full bg-current opacity-40 transition group-hover:opacity-90" />
                    </div>

                    {/* Bar Content */}
                    <div className="relative z-10 flex min-w-0 flex-1 items-center justify-between gap-1 px-1">
                      <span className="truncate font-mono text-[9.5px] font-semibold text-[var(--fg)]">
                        {task.durationDays}d
                      </span>
                      <span className="hidden truncate text-[9px] text-[var(--fg-2)] @[520px]:inline">
                        {task.progress}%
                      </span>
                    </div>

                    {/* Right Resize Handle */}
                    <div
                      role="presentation"
                      onPointerDown={(e) => startDrag(e, task, "resize-right")}
                      onPointerMove={handlePointerMove}
                      onPointerUp={finishDrag}
                      onPointerCancel={finishDrag}
                      title="Drag to resize duration"
                      className="relative z-20 flex h-full w-2.5 shrink-0 cursor-ew-resize items-center justify-center hover:bg-white/15"
                    >
                      <span className="h-2.5 w-0.5 rounded-full bg-current opacity-40 transition group-hover:opacity-90" />
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Footer Status Strip */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-2)]/65 px-2.5 py-1.5 text-[10px] @[480px]:px-3">
        <div className="flex min-w-0 items-center gap-2 text-[var(--muted)]">
          <GitCommitHorizontal size={12} className="shrink-0 text-[var(--accent)]" aria-hidden="true" />
          {activeTask ? (
            <span className="truncate text-[var(--fg-2)]">
              <strong className="font-semibold text-[var(--fg)]">
                {activeTask.title}
              </strong>{" "}
              · D{activeTask.startDay + 1}–D
              {activeTask.startDay + activeTask.durationDays} ({activeTask.durationDays}d) ·{" "}
              {cpm.criticalTaskIds.has(activeTask.id)
                ? "Critical Path (0d slack)"
                : `+${cpm.slackById.get(activeTask.id) ?? 0}d slack`}
            </span>
          ) : (
            <span className="truncate">
              Drag bar to reschedule · Drag edges to resize · ←/→ nudge
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 font-mono text-[9.5px] tabular-nums">
          <span className="inline-flex items-center gap-1 text-[var(--fg-2)]">
            <Sparkles size={10} className="text-[var(--accent)]" aria-hidden="true" />
            CP: {cpm.criticalTaskIds.size} tasks
          </span>
          <span className="text-[var(--muted)]">
            Span {cpm.projectFinishDay}d
          </span>
        </div>
      </div>
    </ProShell>
  );
}

export default ProTimelineGanttScheduler;
