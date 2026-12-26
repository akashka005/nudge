"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Archive,
  Check,
  Compass,
  Copy,
  Eye,
  MessageSquare,
  Pin,
  Share2,
  X,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type RadialActionId =
  | "inspect"
  | "duplicate"
  | "comment"
  | "pin"
  | "share"
  | "archive"
  | (string & {});

export interface RadialPieAction {
  id: RadialActionId;
  label: string;
  shortcut: string;
  description: string;
  iconName: "eye" | "copy" | "message" | "pin" | "share" | "archive";
  accentHex?: string;
}

export interface RadialExecutionEvent {
  action: RadialPieAction;
  angleDeg: number;
  count: number;
}

export interface ProRadialPieMenuProps {
  actions?: RadialPieAction[];
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  onActionSelect?: (event: RadialExecutionEvent) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

const DEFAULT_ACTIONS: RadialPieAction[] = [
  {
    id: "inspect",
    label: "Inspect",
    shortcut: "I",
    description: "Reveal layout bounds & tokens",
    iconName: "eye",
    accentHex: "#38bdf8",
  },
  {
    id: "duplicate",
    label: "Duplicate",
    shortcut: "D",
    description: "Clone selected frame layer",
    iconName: "copy",
    accentHex: "#a855f7",
  },
  {
    id: "comment",
    label: "Comment",
    shortcut: "C",
    description: "Drop pinned thread marker",
    iconName: "message",
    accentHex: "#10b981",
  },
  {
    id: "pin",
    label: "Pin",
    shortcut: "P",
    description: "Lock coordinates on canvas",
    iconName: "pin",
    accentHex: "#f75001",
  },
  {
    id: "share",
    label: "Share",
    shortcut: "S",
    description: "Copy signed preview link",
    iconName: "share",
    accentHex: "#f59e0b",
  },
  {
    id: "archive",
    label: "Archive",
    shortcut: "A",
    description: "Move node to cold vault",
    iconName: "archive",
    accentHex: "#ef4444",
  },
];

const OUTER_R = 96;
const INNER_R = 34;
const MENU_HALF = OUTER_R + 18;
const DEAD_ZONE_R = 24;
const SVG_SIZE = 232;
const SVG_CENTER = SVG_SIZE / 2;

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function describeAnnularSector(
  cx: number,
  cy: number,
  innerR: number,
  outerR: number,
  startDeg: number,
  endDeg: number,
): string {
  const sRad = degToRad(startDeg);
  const eRad = degToRad(endDeg);
  const x1 = cx + outerR * Math.cos(sRad);
  const y1 = cy + outerR * Math.sin(sRad);
  const x2 = cx + outerR * Math.cos(eRad);
  const y2 = cy + outerR * Math.sin(eRad);
  const x3 = cx + innerR * Math.cos(eRad);
  const y3 = cy + innerR * Math.sin(eRad);
  const x4 = cx + innerR * Math.cos(sRad);
  const y4 = cy + innerR * Math.sin(sRad);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;

  return [
    `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`,
    `L ${x3.toFixed(2)} ${y3.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${x4.toFixed(2)} ${y4.toFixed(2)}`,
    "Z",
  ].join(" ");
}

function renderActionIcon(
  name: RadialPieAction["iconName"],
  size = 15,
): ReactNode {
  switch (name) {
    case "eye":
      return <Eye size={size} aria-hidden="true" />;
    case "copy":
      return <Copy size={size} aria-hidden="true" />;
    case "message":
      return <MessageSquare size={size} aria-hidden="true" />;
    case "pin":
      return <Pin size={size} aria-hidden="true" />;
    case "share":
      return <Share2 size={size} aria-hidden="true" />;
    case "archive":
      return <Archive size={size} aria-hidden="true" />;
  }
}

export function ProRadialPieMenu({
  actions = DEFAULT_ACTIONS,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  onActionSelect,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProRadialPieMenuProps) {
  const uid = useId();
  const { reduced, snappy } = useProMotion();

  const [isOpen, setIsOpen] = useControllable<boolean>(
    controlledOpen,
    defaultOpen,
    onOpenChange,
  );
  const [center, setCenter] = useState<{ x: number; y: number }>({
    x: 180,
    y: 138,
  });
  const [activeIndex, setActiveIndex] = useState<number | null>(0);
  const [pointerAngle, setPointerAngle] = useState<number | null>(null);
  const [lastEvent, setLastEvent] = useState<RadialExecutionEvent | null>(null);

  // Live canvas specimen state mutated by radial actions so demo feels genuinely alive
  const [canvasState, setCanvasState] = useState({
    inspected: false,
    copies: 1,
    comments: 2,
    pinned: false,
    shared: false,
    archived: false,
  });

  const stageRef = useRef<HTMLDivElement>(null);
  const menuFocusRef = useRef<HTMLDivElement>(null);
  const pressOriginRef = useRef<{
    x: number;
    y: number;
    time: number;
    wasAlreadyOpen: boolean;
  } | null>(null);
  const execCountRef = useRef<number>(0);

  const sectorCount = Math.max(1, actions.length);
  const sliceDeg = 360 / sectorCount;

  const clampCenter = useCallback((rawX: number, rawY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: rawX, y: rawY };
    const padX = Math.min(MENU_HALF, rect.width / 2);
    const padY = Math.min(MENU_HALF, rect.height / 2);
    return {
      x: Math.max(padX, Math.min(rect.width - padX, rawX)),
      y: Math.max(padY, Math.min(rect.height - padY, rawY)),
    };
  }, []);

  const computeSectorFromPoint = useCallback(
    (clientX: number, clientY: number, menuCenter: { x: number; y: number }) => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return { idx: null as number | null, angle: null as number | null };
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const dx = px - menuCenter.x;
      const dy = py - menuCenter.y;
      const dist = Math.hypot(dx, dy);

      if (dist < DEAD_ZONE_R) {
        return { idx: null, angle: null };
      }

      const rawDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
      // Sector 0 is centered at -90 deg (top), spanning [-90 - slice/2, -90 + slice/2]
      const normalized = (((rawDeg + 90 + sliceDeg / 2) % 360) + 360) % 360;
      const idx = Math.floor(normalized / sliceDeg) % sectorCount;
      return { idx, angle: Math.round(rawDeg) };
    },
    [sectorCount, sliceDeg],
  );

  const executeSector = useCallback(
    (idx: number) => {
      const action = actions[idx];
      if (!action || disabled) return;

      execCountRef.current += 1;
      const midAngle = Math.round(-90 + idx * sliceDeg);
      const evt: RadialExecutionEvent = {
        action,
        angleDeg: midAngle,
        count: execCountRef.current,
      };
      setLastEvent(evt);
      setIsOpen(false);
      setPointerAngle(null);

      setCanvasState((prev) => {
        switch (action.id) {
          case "inspect":
            return { ...prev, inspected: !prev.inspected };
          case "duplicate":
            return { ...prev, copies: prev.copies + 1 };
          case "comment":
            return { ...prev, comments: prev.comments + 1 };
          case "pin":
            return { ...prev, pinned: !prev.pinned };
          case "share":
            return { ...prev, shared: true };
          case "archive":
            return { ...prev, archived: !prev.archived };
          default:
            return prev;
        }
      });

      onActionSelect?.(evt);
    },
    [actions, disabled, onActionSelect, setIsOpen, sliceDeg],
  );

  const openAtStagePoint = useCallback(
    (localX: number, localY: number) => {
      const nextCenter = clampCenter(localX, localY);
      setCenter(nextCenter);
      setActiveIndex(0);
      setPointerAngle(null);
      setIsOpen(true);
      requestAnimationFrame(() => {
        menuFocusRef.current?.focus();
      });
      return nextCenter;
    },
    [clampCenter, setIsOpen],
  );

  const handleOpenCentered = useCallback(() => {
    if (disabled) return;
    const rect = stageRef.current?.getBoundingClientRect();
    const cx = rect ? rect.width / 2 : 180;
    const cy = rect ? rect.height / 2 : 138;
    openAtStagePoint(cx, cy);
  }, [disabled, openAtStagePoint]);

  const handleContextMenu = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      if (disabled) return;
      e.preventDefault();
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return;
      openAtStagePoint(e.clientX - rect.left, e.clientY - rect.top);
    },
    [disabled, openAtStagePoint],
  );

  const handlePointerDown = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (disabled) return;
      // Ignore clicks on top toolbar buttons
      if ((e.target as HTMLElement).closest("button[data-radial-control]")) {
        return;
      }
      if (e.button === 2) return; // Handled by onContextMenu

      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect) return;
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;

      if (isOpen) {
        const { idx } = computeSectorFromPoint(e.clientX, e.clientY, center);
        if (idx !== null) {
          executeSector(idx);
        } else {
          setIsOpen(false);
        }
        pressOriginRef.current = null;
        return;
      }

      const nextCenter = openAtStagePoint(localX, localY);
      setActiveIndex(null);
      pressOriginRef.current = {
        x: nextCenter.x,
        y: nextCenter.y,
        time: performance.now(),
        wasAlreadyOpen: false,
      };
    },
    [
      center,
      computeSectorFromPoint,
      disabled,
      executeSector,
      isOpen,
      openAtStagePoint,
      setIsOpen,
    ],
  );

  const handlePointerMove = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      if (!isOpen || disabled) return;
      const { idx, angle } = computeSectorFromPoint(
        e.clientX,
        e.clientY,
        center,
      );
      setActiveIndex(idx);
      setPointerAngle(angle);
    },
    [center, computeSectorFromPoint, disabled, isOpen],
  );

  const handlePointerUp = useCallback(
    (e: PointerEvent<HTMLDivElement>) => {
      const origin = pressOriginRef.current;
      pressOriginRef.current = null;
      if (!origin || !isOpen || disabled) return;

      const elapsed = performance.now() - origin.time;
      const { idx } = computeSectorFromPoint(e.clientX, e.clientY, center);

      // Press-drag-release gesture executes immediately if dragged to a wedge or held > 170ms
      if (idx !== null && (elapsed > 150 || pointerAngle !== null)) {
        executeSector(idx);
      }
    },
    [
      center,
      computeSectorFromPoint,
      disabled,
      executeSector,
      isOpen,
      pointerAngle,
    ],
  );

  const handleMenuKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (!isOpen || disabled) return;

      if (e.key === "ArrowRight" || e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) =>
          prev === null ? 0 : (prev + 1) % sectorCount,
        );
        return;
      }
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          prev === null ? sectorCount - 1 : (prev - 1 + sectorCount) % sectorCount,
        );
        return;
      }
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (activeIndex !== null) executeSector(activeIndex);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setIsOpen(false);
        return;
      }

      // Single-letter shortcut match
      const upper = e.key.toUpperCase();
      const shortcutIdx = actions.findIndex(
        (a) => a.shortcut.toUpperCase() === upper,
      );
      if (shortcutIdx >= 0) {
        e.preventDefault();
        executeSector(shortcutIdx);
      }
    },
    [actions, activeIndex, disabled, executeSector, isOpen, sectorCount, setIsOpen],
  );

  // Close on window escape if menu is open while focus moved elsewhere
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, setIsOpen]);

  const effectiveState =
    state !== "ready" ? state : actions.length === 0 ? "empty" : "ready";

  if (effectiveState !== "ready") {
    return (
      <ProShell className={className}>
        <ProStateView
          kind={effectiveState}
          title={
            effectiveState === "loading"
              ? "Calibrating radial menu…"
              : effectiveState === "error"
                ? "Radial gesture engine error"
                : "No radial sectors configured"
          }
          detail={
            effectiveState === "error"
              ? "Unable to register pointer gesture bounds."
              : effectiveState === "empty"
                ? "Provide radial action sectors to display the pie menu."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const activeAction =
    activeIndex !== null ? actions[activeIndex] ?? null : null;

  return (
    <ProShell
      className={`@container flex h-full min-h-[296px] max-w-full flex-col select-none ${
        disabled ? "pointer-events-none opacity-60" : ""
      } ${className}`}
    >
      {/* Top Interactive Bar */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/75 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--accent-soft)] text-[var(--accent)]">
            <Compass size={13} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[12px] font-semibold text-[var(--fg)]">
              Radial Pie Studio
            </p>
            <p className="truncate text-[10px] text-[var(--muted)]">
              Click, press-hold, or right-click canvas
            </p>
          </div>
        </div>

        <button
          type="button"
          data-radial-control="true"
          disabled={disabled}
          onClick={() => (isOpen ? setIsOpen(false) : handleOpenCentered())}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[var(--border-hi)] bg-[var(--surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--fg)] transition hover:border-[var(--accent)]/60 hover:text-[var(--accent)]"
        >
          {isOpen ? (
            <>
              <X size={11} aria-hidden="true" />
              Close Menu
            </>
          ) : (
            <>
              <Compass size={11} aria-hidden="true" />
              Open Menu
            </>
          )}
        </button>
      </div>

      {/* Gesture-Driven Studio Canvas */}
      <div
        ref={stageRef}
        onContextMenu={handleContextMenu}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="dot-grid-bg relative flex min-h-[224px] flex-1 cursor-crosshair items-center justify-center overflow-hidden bg-[#0a0a0d] text-white"
      >
        {/* Subtle studio specimen frame that reacts to pie menu actions */}
        <div
          className={`pointer-events-none relative w-[224px] max-w-[82%] rounded-2xl border p-3.5 transition-all ${
            canvasState.archived
              ? "border-white/10 bg-white/[0.02] opacity-45"
              : canvasState.inspected
                ? "border-sky-400/70 bg-sky-500/[0.08] shadow-[0_0_0_1px_rgba(56,189,248,0.3)]"
                : "border-white/12 bg-white/[0.04]"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="truncate font-mono text-[10.5px] font-semibold text-white/90">
              Hero_Header_v4.fig
            </span>
            <span className="rounded-full bg-white/10 px-1.5 py-0.5 font-mono text-[9px] text-white/70">
              {canvasState.copies}x
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-1.5">
            <div className="col-span-2 h-8 rounded-lg bg-gradient-to-br from-[#f75001]/35 to-white/5 ring-1 ring-white/10" />
            <div className="h-8 rounded-lg bg-white/5 ring-1 ring-white/10" />
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 font-mono text-[9px] text-white/60">
            <span>{canvasState.comments} notes</span>
            {canvasState.pinned && (
              <span className="rounded-full bg-[#f75001]/25 px-1.5 py-px text-[#ff864c]">
                Pinned
              </span>
            )}
            {canvasState.inspected && (
              <span className="rounded-full bg-sky-500/25 px-1.5 py-px text-sky-300">
                224×112px
              </span>
            )}
            {canvasState.shared && (
              <span className="rounded-full bg-amber-500/20 px-1.5 py-px text-amber-300">
                Link Copied
              </span>
            )}
            {canvasState.archived && (
              <span className="rounded-full bg-rose-500/25 px-1.5 py-px text-rose-300">
                Archived
              </span>
            )}
          </div>
        </div>

        {/* 6-Wedge SVG Radial Pie Menu */}
        <AnimatePresence>
          {isOpen && (
            <motion.div
              ref={menuFocusRef}
              key="radial-menu"
              tabIndex={0}
              role="menu"
              aria-label="Radial pie actions"
              aria-activedescendant={
                activeAction ? `${uid}-sector-${activeAction.id}` : undefined
              }
              onKeyDown={handleMenuKeyDown}
              initial={
                reduced
                  ? { opacity: 1 }
                  : { opacity: 0, scale: 0.72 }
              }
              animate={{ opacity: 1, scale: 1 }}
              exit={
                reduced
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.78 }
              }
              transition={snappy}
              style={{
                left: center.x - SVG_CENTER,
                top: center.y - SVG_CENTER,
                width: SVG_SIZE,
                height: SVG_SIZE,
              }}
              className="absolute z-30 rounded-full focus:outline-none"
            >
              <svg
                width={SVG_SIZE}
                height={SVG_SIZE}
                viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
                className="overflow-visible drop-shadow-[0_18px_36px_rgba(0,0,0,0.75)]"
              >
                {/* Ambient backing halo */}
                <circle
                  cx={SVG_CENTER}
                  cy={SVG_CENTER}
                  r={OUTER_R + 4}
                  fill="rgba(10,10,14,0.82)"
                  stroke="rgba(255,255,255,0.08)"
                  strokeWidth="1"
                />

                {actions.map((action, idx) => {
                  const midDeg = -90 + idx * sliceDeg;
                  const gapDeg = 2.4;
                  const startDeg = midDeg - sliceDeg / 2 + gapDeg / 2;
                  const endDeg = midDeg + sliceDeg / 2 - gapDeg / 2;
                  const isActive = activeIndex === idx;

                  const pushDist = isActive && !reduced ? 7 : 0;
                  const tx = Math.cos(degToRad(midDeg)) * pushDist;
                  const ty = Math.sin(degToRad(midDeg)) * pushDist;

                  const iconR = (INNER_R + OUTER_R) / 2;
                  const ix = SVG_CENTER + iconR * Math.cos(degToRad(midDeg));
                  const iy = SVG_CENTER + iconR * Math.sin(degToRad(midDeg));
                  const pathD = describeAnnularSector(
                    SVG_CENTER,
                    SVG_CENTER,
                    INNER_R + 2,
                    isActive ? OUTER_R + 3 : OUTER_R,
                    startDeg,
                    endDeg,
                  );

                  return (
                    <motion.g
                      key={action.id}
                      id={`${uid}-sector-${action.id}`}
                      role="menuitem"
                      aria-label={`${action.label} (${action.shortcut})`}
                      animate={{ x: tx, y: ty }}
                      transition={snappy}
                      className="cursor-pointer"
                    >
                      <path
                        d={pathD}
                        fill={
                          isActive
                            ? action.accentHex ?? "#f75001"
                            : "rgba(24,24,29,0.94)"
                        }
                        fillOpacity={isActive ? 0.92 : 0.94}
                        stroke={
                          isActive
                            ? "rgba(255,255,255,0.45)"
                            : "rgba(255,255,255,0.12)"
                        }
                        strokeWidth={isActive ? 1.5 : 1}
                      />
                      <foreignObject
                        x={ix - 24}
                        y={iy - 17}
                        width={48}
                        height={34}
                        className="pointer-events-none"
                      >
                        <div className="flex h-full w-full flex-col items-center justify-center gap-0.5 text-center">
                          <span
                            className={
                              isActive ? "text-white" : "text-zinc-300"
                            }
                          >
                            {renderActionIcon(action.iconName, 14)}
                          </span>
                          <span
                            className={`text-[8.5px] font-semibold leading-none tracking-tight ${
                              isActive ? "text-white" : "text-zinc-400"
                            }`}
                          >
                            {action.label}
                          </span>
                        </div>
                      </foreignObject>
                    </motion.g>
                  );
                })}

                {/* Center Hub Ring + Active Angle Pointer */}
                <circle
                  cx={SVG_CENTER}
                  cy={SVG_CENTER}
                  r={INNER_R - 2}
                  fill="#101014"
                  stroke="rgba(255,255,255,0.16)"
                  strokeWidth="1"
                />

                {activeIndex !== null && (
                  <motion.circle
                    cx={
                      SVG_CENTER +
                      (INNER_R - 2) *
                        Math.cos(degToRad(-90 + activeIndex * sliceDeg))
                    }
                    cy={
                      SVG_CENTER +
                      (INNER_R - 2) *
                        Math.sin(degToRad(-90 + activeIndex * sliceDeg))
                    }
                    r={3.5}
                    fill={activeAction?.accentHex ?? "#f75001"}
                    transition={snappy}
                  />
                )}
              </svg>

              {/* Center Hub Label */}
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="flex max-w-[56px] flex-col items-center text-center">
                  <span className="truncate text-[9.5px] font-semibold text-white">
                    {activeAction ? activeAction.label : "Cancel"}
                  </span>
                  <span className="font-mono text-[8px] text-zinc-400">
                    {activeAction ? `[${activeAction.shortcut}]` : "Center"}
                  </span>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Action Telemetry Chip Bar */}
      <div
        aria-live="polite"
        className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] bg-[var(--surface-2)]/85 px-3 py-1.5 text-[10.5px]"
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <AnimatePresence mode="wait" initial={false}>
            {lastEvent ? (
              <motion.div
                key={lastEvent.count}
                initial={reduced ? { opacity: 1 } : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={snappy}
                className="flex min-w-0 items-center gap-1.5"
              >
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                  <Check size={10} aria-hidden="true" />
                </span>
                <span className="truncate font-medium text-[var(--fg)]">
                  {lastEvent.action.label}
                </span>
                <span className="rounded-full border border-[var(--border)] bg-[var(--surface)] px-1.5 py-px font-mono text-[9px] text-[var(--muted)]">
                  {lastEvent.angleDeg}° · #{lastEvent.count}
                </span>
              </motion.div>
            ) : (
              <span className="truncate text-[var(--muted)]">
                Telemetry ready · drag toward any wedge to fire
              </span>
            )}
          </AnimatePresence>
        </div>

        <span className="hidden font-mono text-[9.5px] text-[var(--muted)] @[380px]:inline">
          ← → Cycle · ⏎ Run · Esc Close
        </span>
      </div>
    </ProShell>
  );
}

export default ProRadialPieMenu;
