"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import {
  Activity,
  Bot,
  Inbox,
  Layers,
  Settings,
  Sparkles,
  Terminal,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type DockAppId =
  | "canvas"
  | "terminal"
  | "metrics"
  | "agents"
  | "inbox"
  | "settings"
  | (string & {});

export interface SpatialDockApp {
  id: DockAppId;
  name: string;
  role: string;
  accentHex: string;
  running: boolean;
  badgeCount?: number;
  statusLine: string;
  metricBadge: string;
  iconName: "layers" | "terminal" | "activity" | "bot" | "inbox" | "settings";
}

export interface ProSpatialDockBarProps {
  apps?: SpatialDockApp[];
  activeAppId?: DockAppId;
  defaultActiveAppId?: DockAppId;
  onActiveAppChange?: (id: DockAppId) => void;
  onSelectApp?: (app: SpatialDockApp) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

const DEFAULT_APPS: SpatialDockApp[] = [
  {
    id: "canvas",
    name: "Canvas",
    role: "Vector Artboard",
    accentHex: "#f75001",
    running: true,
    statusLine: "Hero_v4.fig · 125% zoom",
    metricBadge: "60 fps",
    iconName: "layers",
  },
  {
    id: "terminal",
    name: "Terminal",
    role: "Build Shell",
    accentHex: "#10b981",
    running: true,
    statusLine: "next build ✓ compiled 1.8s",
    metricBadge: "zsh",
    iconName: "terminal",
  },
  {
    id: "metrics",
    name: "Metrics",
    role: "Edge Telemetry",
    accentHex: "#38bdf8",
    running: true,
    statusLine: "P99 24ms · 99.99% healthy",
    metricBadge: "Live",
    iconName: "activity",
  },
  {
    id: "agents",
    name: "Agents",
    role: "Autonomous Swarm",
    accentHex: "#a855f7",
    running: true,
    badgeCount: 3,
    statusLine: "3 tasks verified · 0 blocked",
    metricBadge: "3 runs",
    iconName: "bot",
  },
  {
    id: "inbox",
    name: "Inbox",
    role: "Design Reviews",
    accentHex: "#f59e0b",
    running: true,
    badgeCount: 5,
    statusLine: "Maya commented on Dock Bar",
    metricBadge: "5 new",
    iconName: "inbox",
  },
  {
    id: "settings",
    name: "Settings",
    role: "Workspace Prefs",
    accentHex: "#71717a",
    running: false,
    statusLine: "Click to launch Preferences",
    metricBadge: "Idle",
    iconName: "settings",
  },
];

function renderAppIcon(iconName: SpatialDockApp["iconName"], size = 20): ReactNode {
  switch (iconName) {
    case "layers":
      return <Layers size={size} aria-hidden="true" />;
    case "terminal":
      return <Terminal size={size} aria-hidden="true" />;
    case "activity":
      return <Activity size={size} aria-hidden="true" />;
    case "bot":
      return <Bot size={size} aria-hidden="true" />;
    case "inbox":
      return <Inbox size={size} aria-hidden="true" />;
    case "settings":
      return <Settings size={size} aria-hidden="true" />;
  }
}

/** Miniature Window Peek visual tailored to each studio app. */
function WindowPeekGraphic({ app }: { app: SpatialDockApp }) {
  switch (app.id) {
    case "canvas":
      return (
        <div className="relative h-14 w-full overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--canvas)]/70 p-2">
          <div className="flex h-full items-center justify-between gap-2">
            <div className="flex h-full w-14 flex-col justify-between rounded border border-[var(--accent)]/50 bg-[var(--accent-soft)] p-1.5">
              <span className="h-1.5 w-8 rounded-full bg-[var(--accent)]" />
              <span className="h-3 w-full rounded-sm bg-[var(--surface-3)]/80" />
            </div>
            <div className="flex flex-1 flex-col gap-1">
              <div className="h-2 w-4/5 rounded-full bg-[var(--surface-3)]" />
              <div className="h-2 w-3/5 rounded-full bg-[var(--surface-3)]/70" />
              <div className="mt-0.5 flex gap-1">
                <span className="h-2.5 w-5 rounded bg-[var(--accent)]/80" />
                <span className="h-2.5 w-7 rounded bg-[var(--surface-3)]" />
              </div>
            </div>
          </div>
        </div>
      );
    case "terminal":
      return (
        <div className="flex h-14 w-full flex-col justify-center gap-1 rounded-lg border border-[var(--border)] bg-[#070709] px-2.5 py-1.5 font-mono text-[8.5px] leading-tight text-zinc-300">
          <p className="truncate">
            <span className="text-emerald-400">$</span> pnpm deploy --prod
          </p>
          <p className="truncate text-zinc-400">✓ 48 routes compiled (1.8s)</p>
          <p className="truncate text-emerald-400">● Live on 34 edge PoPs</p>
        </div>
      );
    case "metrics":
      return (
        <div className="flex h-14 w-full items-end gap-1 rounded-lg border border-[var(--border)] bg-[var(--canvas)]/70 px-2 pt-2 pb-1.5">
          <svg
            viewBox="0 0 120 38"
            className="h-full w-full overflow-visible"
            aria-hidden="true"
          >
            <path
              d="M2 30 L18 24 L34 27 L52 16 L70 19 L88 10 L104 13 L118 6"
              fill="none"
              stroke="#38bdf8"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="118" cy="6" r="2.8" fill="#38bdf8" />
          </svg>
        </div>
      );
    case "agents":
      return (
        <div className="flex h-14 w-full flex-col justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--canvas)]/70 px-2 py-1.5">
          {[
            { label: "Planner DAG", tone: "bg-emerald-400" },
            { label: "Patch Runner", tone: "bg-purple-400" },
            { label: "Critic Eval", tone: "bg-sky-400" },
          ].map((row) => (
            <div key={row.label} className="flex items-center justify-between text-[9px]">
              <span className="flex items-center gap-1.5 text-[var(--fg-2)]">
                <span className={`h-1.5 w-1.5 rounded-full ${row.tone}`} />
                {row.label}
              </span>
              <span className="font-mono text-[8px] text-[var(--muted)]">OK</span>
            </div>
          ))}
        </div>
      );
    case "inbox":
      return (
        <div className="flex h-14 w-full flex-col justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--canvas)]/70 px-2 py-1.5">
          <div className="flex items-center gap-1.5 text-[9px]">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent)]" />
            <span className="truncate font-medium text-[var(--fg)]">
              PR #842 Spatial Dock
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[9px]">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
            <span className="truncate text-[var(--muted)]">
              Token contrast audit ready
            </span>
          </div>
        </div>
      );
    default:
      return (
        <div className="flex h-14 w-full flex-col justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--canvas)]/70 px-2.5 py-1.5">
          <div className="flex items-center justify-between text-[9px] text-[var(--fg-2)]">
            <span>Spring Physics</span>
            <span className="h-2.5 w-5 rounded-full bg-[var(--accent)] p-0.5">
              <span className="ml-auto block h-1.5 w-1.5 rounded-full bg-white" />
            </span>
          </div>
          <div className="flex items-center justify-between text-[9px] text-[var(--muted)]">
            <span>Reduced Motion</span>
            <span className="font-mono text-[8px]">Auto</span>
          </div>
        </div>
      );
  }
}

interface DockIconButtonProps {
  app: SpatialDockApp;
  index: number;
  total: number;
  isActive: boolean;
  isRunning: boolean;
  isPeeked: boolean;
  bounceSeq: number;
  mouseX: MotionValue<number>;
  baseSize: number;
  peakSize: number;
  reduced: boolean;
  disabled: boolean;
  buttonRef: (el: HTMLButtonElement | null) => void;
  onHoverChange: (id: DockAppId | null) => void;
  onActivate: (app: SpatialDockApp) => void;
  onKeyNav: (e: KeyboardEvent<HTMLButtonElement>, idx: number) => void;
}

function DockIconButton({
  app,
  index,
  total,
  isActive,
  isRunning,
  isPeeked,
  bounceSeq,
  mouseX,
  baseSize,
  peakSize,
  reduced,
  disabled,
  buttonRef,
  onHoverChange,
  onActivate,
  onKeyNav,
}: DockIconButtonProps) {
  const localRef = useRef<HTMLButtonElement | null>(null);
  const { snappy } = useProMotion();

  const distance = useTransform(mouseX, (val) => {
    if (!Number.isFinite(val)) return 240;
    const rect = localRef.current?.getBoundingClientRect();
    if (!rect) return 240;
    const center = rect.left + rect.width / 2;
    return val - center;
  });

  const targetSize = useTransform(
    distance,
    [-125, 0, 125],
    [baseSize, reduced ? baseSize : peakSize, baseSize],
  );
  const size = useSpring(targetSize, {
    stiffness: 380,
    damping: 26,
    mass: 0.45,
  });

  const targetLift = useTransform(
    distance,
    [-110, 0, 110],
    [0, reduced ? 0 : -8, 0],
  );
  const liftY = useSpring(targetLift, {
    stiffness: 380,
    damping: 26,
    mass: 0.45,
  });

  // Align Window Peek cleanly so leftmost/rightmost icons never clip inside 360px cards
  const peekAlignClass =
    index === 0
      ? "left-0"
      : index === total - 1
        ? "right-0"
        : "left-1/2 -translate-x-1/2";

  return (
    <div className="relative flex flex-col items-center">
      {/* Floating Window Peek Card */}
      <AnimatePresence>
        {isPeeked && !disabled && (
          <motion.div
            key={`peek-${app.id}`}
            role="tooltip"
            initial={
              reduced
                ? { opacity: 1 }
                : { opacity: 0, y: 8, scale: 0.92 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reduced
                ? { opacity: 0 }
                : { opacity: 0, y: 6, scale: 0.94 }
            }
            transition={snappy}
            className={`pointer-events-none absolute bottom-[calc(100%+16px)] z-30 w-[184px] rounded-2xl border border-[var(--border-hi)] bg-[var(--surface)]/95 p-2.5 shadow-[0_18px_40px_-14px_rgba(0,0,0,0.65)] backdrop-blur-md ${peekAlignClass}`}
          >
            {/* Mini Window Chrome Header */}
            <div className="mb-1.5 flex items-center justify-between gap-1.5">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="flex items-center gap-0.5" aria-hidden="true">
                  <span className="h-1.5 w-1.5 rounded-full bg-rose-400/80" />
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400/80" />
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400/80" />
                </span>
                <span className="truncate text-[10.5px] font-semibold text-[var(--fg)]">
                  {app.name}
                </span>
              </div>
              <span
                className={`shrink-0 rounded-full px-1.5 py-px font-mono text-[8.5px] font-medium ${
                  isRunning
                    ? "bg-emerald-500/15 text-emerald-500"
                    : "bg-[var(--surface-3)] text-[var(--muted)]"
                }`}
              >
                {isActive ? "Focused" : isRunning ? "Running" : "Launch"}
              </span>
            </div>

            <WindowPeekGraphic app={app} />

            <div className="mt-1.5 flex items-center justify-between gap-1 text-[9.5px]">
              <span className="truncate text-[var(--muted)]">
                {app.statusLine}
              </span>
              <span className="shrink-0 font-mono text-[8.5px] text-[var(--fg-2)]">
                {app.metricBadge}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Magnifying Spring Icon Button */}
      <motion.div style={{ y: liftY }} className="relative flex items-center justify-center">
        <motion.button
          ref={(el) => {
            localRef.current = el;
            buttonRef(el);
          }}
          type="button"
          disabled={disabled}
          tabIndex={isActive ? 0 : -1}
          aria-label={`${app.name} — ${app.role}${isRunning ? " (running)" : ""}${app.badgeCount ? `, ${app.badgeCount} notifications` : ""}`}
          aria-pressed={isActive}
          style={{ width: size, height: size }}
          animate={
            bounceSeq > 0 && !reduced
              ? { y: [0, -11, 0, -4, 0] }
              : { y: 0 }
          }
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          onMouseEnter={() => onHoverChange(app.id)}
          onMouseLeave={() => onHoverChange(null)}
          onFocus={() => onHoverChange(app.id)}
          onBlur={() => onHoverChange(null)}
          onClick={() => onActivate(app)}
          onKeyDown={(e) => onKeyNav(e, index)}
          className={`relative flex items-center justify-center rounded-2xl border transition-colors focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:outline-none ${
            isActive
              ? "border-[var(--border-hi)] bg-[var(--surface-3)] shadow-[0_8px_22px_-8px_rgba(0,0,0,0.55)]"
              : "border-[var(--border)] bg-[var(--surface-2)] hover:border-[var(--border-hi)]"
          }`}
        >
          {/* Subtle tinted radial halo matching app identity */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-2xl opacity-20"
            style={{
              background: `radial-gradient(circle at 30% 25%, ${app.accentHex}, transparent 72%)`,
            }}
          />

          <span
            className="relative z-10 flex items-center justify-center"
            style={{ color: isActive ? app.accentHex : "var(--fg)" }}
          >
            {renderAppIcon(app.iconName, baseSize < 42 ? 17 : 20)}
          </span>

          {/* Notification Badge */}
          {typeof app.badgeCount === "number" && app.badgeCount > 0 && (
            <motion.span
              initial={reduced ? false : { scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="absolute -top-1 -right-1 z-20 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--accent)] px-1 font-mono text-[9px] font-bold text-[var(--accent-fg)] shadow-sm ring-2 ring-[var(--surface)]"
            >
              {app.badgeCount}
            </motion.span>
          )}
        </motion.button>
      </motion.div>

      {/* Active / Running Indicator Dot */}
      <div className="mt-1.5 flex h-1.5 items-center justify-center">
        <motion.span
          animate={{
            scale: isRunning ? 1 : 0,
            opacity: isRunning ? 1 : 0,
            width: isActive ? 12 : 4,
          }}
          transition={snappy}
          className="block h-1 rounded-full"
          style={{
            backgroundColor: isActive ? "var(--accent)" : "var(--muted)",
          }}
        />
      </div>
    </div>
  );
}

export function ProSpatialDockBar({
  apps = DEFAULT_APPS,
  activeAppId: controlledActiveId,
  defaultActiveAppId = "canvas",
  onActiveAppChange,
  onSelectApp,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProSpatialDockBarProps) {
  const uid = useId();
  const { reduced, snappy } = useProMotion();

  const [activeAppId, setActiveAppId] = useControllable<DockAppId>(
    controlledActiveId,
    defaultActiveAppId,
    onActiveAppChange,
  );
  const [hoveredId, setHoveredId] = useState<DockAppId | null>(null);
  const [launchedIds, setLaunchedIds] = useState<Record<string, boolean>>({});
  const [clearedBadges, setClearedBadges] = useState<Record<string, boolean>>(
    {},
  );
  const [bounceCounts, setBounceCounts] = useState<Record<string, number>>({});
  const [compactDock, setCompactDock] = useState<boolean>(false);

  const shellRef = useRef<HTMLDivElement>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const mouseX = useMotionValue<number>(Infinity);

  useEffect(() => {
    const el = shellRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 600;
      setCompactDock(width < 430);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const hydratedApps = useMemo(
    () =>
      apps.map((app) => ({
        ...app,
        running: app.running || Boolean(launchedIds[app.id]),
        badgeCount: clearedBadges[app.id] ? 0 : app.badgeCount,
      })),
    [apps, clearedBadges, launchedIds],
  );

  const activeApp =
    hydratedApps.find((a) => a.id === activeAppId) ?? hydratedApps[0] ?? null;

  const handleActivate = useCallback(
    (app: SpatialDockApp) => {
      if (disabled) return;
      setActiveAppId(app.id);
      setLaunchedIds((prev) => ({ ...prev, [app.id]: true }));
      if (app.badgeCount && app.badgeCount > 0) {
        setClearedBadges((prev) => ({ ...prev, [app.id]: true }));
      }
      setBounceCounts((prev) => ({
        ...prev,
        [app.id]: (prev[app.id] ?? 0) + 1,
      }));
      onSelectApp?.(app);
    },
    [disabled, onSelectApp, setActiveAppId],
  );

  const handleKeyNav = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
      if (disabled || hydratedApps.length === 0) return;

      if (e.key === "ArrowRight") {
        e.preventDefault();
        const nextIdx = (idx + 1) % hydratedApps.length;
        const target = hydratedApps[nextIdx];
        if (target) {
          setActiveAppId(target.id);
          setHoveredId(target.id);
          buttonRefs.current[nextIdx]?.focus();
        }
        return;
      }

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        const nextIdx = (idx - 1 + hydratedApps.length) % hydratedApps.length;
        const target = hydratedApps[nextIdx];
        if (target) {
          setActiveAppId(target.id);
          setHoveredId(target.id);
          buttonRefs.current[nextIdx]?.focus();
        }
        return;
      }

      if (e.key === "Home") {
        e.preventDefault();
        const first = hydratedApps[0];
        if (first) {
          setActiveAppId(first.id);
          setHoveredId(first.id);
          buttonRefs.current[0]?.focus();
        }
        return;
      }

      if (e.key === "End") {
        e.preventDefault();
        const lastIdx = hydratedApps.length - 1;
        const last = hydratedApps[lastIdx];
        if (last) {
          setActiveAppId(last.id);
          setHoveredId(last.id);
          buttonRefs.current[lastIdx]?.focus();
        }
        return;
      }

      if (e.key === "Escape") {
        setHoveredId(null);
      }
    },
    [disabled, hydratedApps, setActiveAppId],
  );

  const effectiveState =
    state !== "ready" ? state : apps.length === 0 ? "empty" : "ready";

  if (effectiveState !== "ready") {
    return (
      <ProShell className={className}>
        <ProStateView
          kind={effectiveState}
          title={
            effectiveState === "loading"
              ? "Mounting spatial dock…"
              : effectiveState === "error"
                ? "Dock services unreachable"
                : "No dock applications"
          }
          detail={
            effectiveState === "error"
              ? "Could not connect to studio window manager."
              : effectiveState === "empty"
                ? "Pass one or more apps to render the magnification dock."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const runningCount = hydratedApps.filter((a) => a.running).length;
  const baseSize = compactDock ? 38 : 46;
  const peakSize = compactDock ? 54 : 68;

  return (
    <ProShell
      className={`@container flex h-full min-h-[268px] max-w-full flex-col justify-between ${
        disabled ? "pointer-events-none opacity-60" : ""
      } ${className}`}
    >
      <div
        ref={shellRef}
        className="dot-grid-bg relative flex flex-1 flex-col justify-between p-3.5"
      >
        {/* Top Studio Telemetry Bar showing active window */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hi)] bg-[var(--surface-2)]"
              style={{ color: activeApp?.accentHex ?? "var(--accent)" }}
            >
              {activeApp ? (
                renderAppIcon(activeApp.iconName, 13)
              ) : (
                <Sparkles size={13} aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <AnimatePresence mode="wait" initial={false}>
                <motion.p
                  key={activeApp?.id ?? "none"}
                  initial={reduced ? { opacity: 1 } : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                  transition={snappy}
                  className="truncate text-[12px] font-semibold text-[var(--fg)]"
                >
                  {activeApp?.name ?? "Workspace"} ·{" "}
                  <span className="font-normal text-[var(--muted)]">
                    {activeApp?.statusLine}
                  </span>
                </motion.p>
              </AnimatePresence>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)]/85 px-2 py-0.5 font-mono text-[9.5px] text-[var(--muted)] backdrop-blur-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {runningCount}/{hydratedApps.length} active
            </span>
          </div>
        </div>

        {/* Center Spatial Guidance Hint */}
        <div className="my-auto flex flex-col items-center justify-center py-6 text-center">
          <p className="font-mono text-[10px] uppercase tracking-widest text-[var(--muted-2)]">
            Hover or use ← → keys to peek windows
          </p>
        </div>

        {/* Floating Proximity-Magnifying Dock Shelf */}
        <div className="relative flex justify-center pt-2">
          <div
            role="toolbar"
            aria-label="Spatial Studio Application Dock"
            id={`${uid}-dock`}
            onMouseMove={(e) => {
              if (!disabled) mouseX.set(e.clientX);
            }}
            onMouseLeave={() => {
              mouseX.set(Infinity);
              setHoveredId(null);
            }}
            className="relative inline-flex items-end gap-1.5 rounded-[22px] border border-[var(--border-hi)] bg-[var(--pill-bg)] px-2.5 pt-2.5 pb-1.5 shadow-[0_22px_50px_-18px_rgba(0,0,0,0.65)] backdrop-blur-xl @[430px]:gap-2.5 @[430px]:px-3.5"
          >
            {hydratedApps.map((app, index) => (
              <DockIconButton
                key={app.id}
                app={app}
                index={index}
                total={hydratedApps.length}
                isActive={app.id === activeApp?.id}
                isRunning={app.running}
                isPeeked={hoveredId === app.id}
                bounceSeq={bounceCounts[app.id] ?? 0}
                mouseX={mouseX}
                baseSize={baseSize}
                peakSize={peakSize}
                reduced={reduced}
                disabled={disabled}
                buttonRef={(el) => {
                  buttonRefs.current[index] = el;
                }}
                onHoverChange={setHoveredId}
                onActivate={handleActivate}
                onKeyNav={handleKeyNav}
              />
            ))}
          </div>
        </div>
      </div>
    </ProShell>
  );
}

export default ProSpatialDockBar;
