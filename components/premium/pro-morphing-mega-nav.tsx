"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Activity,
  ArrowUpRight,
  BookOpen,
  Boxes,
  ChevronDown,
  Cpu,
  FileCode2,
  GitCommitHorizontal,
  Globe,
  Layers,
  Lock,
  Radio,
  ShieldCheck,
  Sparkles,
  Workflow,
  Zap,
} from "lucide-react";
import {
  ProShell,
  ProStateView,
  useControllable,
  useProMotion,
} from "./_shared/motion";

export type MegaMenuId =
  | "platform"
  | "components"
  | "solutions"
  | "resources"
  | (string & {});

export interface MegaNavItem {
  id: string;
  title: string;
  description: string;
  badge?: string;
  shortcut?: string;
  iconName:
    | "cpu"
    | "globe"
    | "workflow"
    | "activity"
    | "layers"
    | "boxes"
    | "sparkles"
    | "zap"
    | "shield"
    | "lock"
    | "book"
    | "commit"
    | "code"
    | "radio";
}

export interface MegaNavSection {
  id: MegaMenuId;
  label: string;
  preferredWidth: number;
  columns: 1 | 2;
  items: MegaNavItem[];
  footerNote: string;
  footerPill: string;
  statusIndicator?: {
    label: string;
    metric: string;
  };
}

export interface ProMorphingMegaNavProps {
  sections?: MegaNavSection[];
  activeMenu?: MegaMenuId | null;
  defaultActiveMenu?: MegaMenuId | null;
  onActiveMenuChange?: (menuId: MegaMenuId | null) => void;
  onSelectItem?: (item: MegaNavItem, section: MegaNavSection) => void;
  state?: "ready" | "loading" | "empty" | "error";
  disabled?: boolean;
  onRetry?: () => void;
  className?: string;
}

const DEFAULT_SECTIONS: MegaNavSection[] = [
  {
    id: "platform",
    label: "Platform",
    preferredWidth: 468,
    columns: 2,
    items: [
      {
        id: "plat-compute",
        title: "Fluid Compute",
        description: "Sub-10ms cold starts with shared concurrency",
        badge: "v4",
        shortcut: "P1",
        iconName: "cpu",
      },
      {
        id: "plat-edge",
        title: "Global Edge Mesh",
        description: "Anycast routing across 34 sovereign regions",
        shortcut: "P2",
        iconName: "globe",
      },
      {
        id: "plat-workflows",
        title: "Durable Workflows",
        description: "Crash-safe step retries & pause/resume runs",
        badge: "New",
        shortcut: "P3",
        iconName: "workflow",
      },
      {
        id: "plat-obs",
        title: "Live Telemetry",
        description: "Streaming OpenTelemetry traces & P99 alerts",
        shortcut: "P4",
        iconName: "activity",
      },
    ],
    statusIndicator: {
      label: "All Edge PoPs Operational",
      metric: "99.99% · 14ms",
    },
    footerNote: "Press Esc to close or ← → to morph",
    footerPill: "US-East · EU-West",
  },
  {
    id: "components",
    label: "Components",
    preferredWidth: 512,
    columns: 2,
    items: [
      {
        id: "comp-nav",
        title: "Spatial Navigation",
        description: "Nested command palettes, docks & radial menus",
        badge: "Pro",
        shortcut: "C1",
        iconName: "layers",
      },
      {
        id: "comp-data",
        title: "Telemetry & Grids",
        description: "Scrubbable charts, Sankey flows & matrices",
        badge: "Pro",
        shortcut: "C2",
        iconName: "boxes",
      },
      {
        id: "comp-agents",
        title: "Agent Studio UI",
        description: "Multi-agent DAGs, reasoning trees & replay",
        badge: "Hot",
        shortcut: "C3",
        iconName: "sparkles",
      },
      {
        id: "comp-motion",
        title: "Interruptible Physics",
        description: "Shared spring tokens with reduced-motion fallback",
        shortcut: "C4",
        iconName: "zap",
      },
    ],
    footerNote: "50 flagship primitives · strict TypeScript",
    footerPill: "⌘K Studio",
  },
  {
    id: "solutions",
    label: "Solutions",
    preferredWidth: 404,
    columns: 1,
    items: [
      {
        id: "sol-ai",
        title: "AI Engineering Teams",
        description:
          "Ship interactive eval matrices, live citations & streaming sandboxes",
        badge: "3.4× faster",
        shortcut: "S1",
        iconName: "sparkles",
      },
      {
        id: "sol-fintech",
        title: "Financial & Ops Dashboards",
        description:
          "High-density KPI decks, cohort heatmaps & audit-ready spreadsheets",
        badge: "SOC2",
        shortcut: "S2",
        iconName: "shield",
      },
      {
        id: "sol-enterprise",
        title: "Enterprise Design Systems",
        description:
          "Dual Dark/Light CSS tokens with WCAG AA keyboard compliance",
        shortcut: "S3",
        iconName: "lock",
      },
    ],
    footerNote: "Zero external runtime lock-in",
    footerPill: "Enterprise Ready",
  },
  {
    id: "resources",
    label: "Resources",
    preferredWidth: 328,
    columns: 1,
    items: [
      {
        id: "res-docs",
        title: "Documentation",
        description: "API props, spring physics & token reference",
        shortcut: "D",
        iconName: "book",
      },
      {
        id: "res-changelog",
        title: "Changelog",
        description: "Weekly drops & performance benchmarks",
        badge: "v4.18",
        shortcut: "L",
        iconName: "commit",
      },
      {
        id: "res-guides",
        title: "Architecture Guides",
        description: "SSR hydration, container queries & a11y patterns",
        shortcut: "G",
        iconName: "code",
      },
      {
        id: "res-status",
        title: "System Status",
        description: "Real-time uptime across CDN & API clusters",
        badge: "Live",
        shortcut: "S",
        iconName: "radio",
      },
    ],
    footerNote: "Updated continuously",
    footerPill: "RSS / JSON",
  },
];

function renderNavIcon(name: MegaNavItem["iconName"], size = 14): ReactNode {
  switch (name) {
    case "cpu":
      return <Cpu size={size} aria-hidden="true" />;
    case "globe":
      return <Globe size={size} aria-hidden="true" />;
    case "workflow":
      return <Workflow size={size} aria-hidden="true" />;
    case "activity":
      return <Activity size={size} aria-hidden="true" />;
    case "layers":
      return <Layers size={size} aria-hidden="true" />;
    case "boxes":
      return <Boxes size={size} aria-hidden="true" />;
    case "sparkles":
      return <Sparkles size={size} aria-hidden="true" />;
    case "zap":
      return <Zap size={size} aria-hidden="true" />;
    case "shield":
      return <ShieldCheck size={size} aria-hidden="true" />;
    case "lock":
      return <Lock size={size} aria-hidden="true" />;
    case "book":
      return <BookOpen size={size} aria-hidden="true" />;
    case "commit":
      return <GitCommitHorizontal size={size} aria-hidden="true" />;
    case "code":
      return <FileCode2 size={size} aria-hidden="true" />;
    case "radio":
      return <Radio size={size} aria-hidden="true" />;
  }
}

export function ProMorphingMegaNav({
  sections = DEFAULT_SECTIONS,
  activeMenu: controlledActiveMenu,
  defaultActiveMenu = "platform",
  onActiveMenuChange,
  onSelectItem,
  state = "ready",
  disabled = false,
  onRetry,
  className = "",
}: ProMorphingMegaNavProps) {
  const uid = useId();
  const { reduced, spring, fluid, snappy } = useProMotion();

  const [activeMenu, setActiveMenu] = useControllable<MegaMenuId | null>(
    controlledActiveMenu,
    defaultActiveMenu,
    onActiveMenuChange,
  );
  const [direction, setDirection] = useState<1 | -1>(1);
  const [stageWidth, setStageWidth] = useState<number>(560);
  const [measuredHeight, setMeasuredHeight] = useState<number>(224);
  const [triggerCenters, setTriggerCenters] = useState<Record<string, number>>(
    {},
  );
  const [selectedNotice, setSelectedNotice] = useState<{
    section: string;
    title: string;
    seq: number;
  } | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLDivElement>(null);
  const triggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const panelFirstLinkRef = useRef<HTMLButtonElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const prevIndexRef = useRef<number>(0);
  const selectSeqRef = useRef<number>(0);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const scheduleClose = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = window.setTimeout(() => {
      setActiveMenu(null);
    }, 170);
  }, [clearCloseTimer, setActiveMenu]);

  useEffect(() => {
    return () => clearCloseTimer();
  }, [clearCloseTimer]);

  const measureGeometry = useCallback(() => {
    const rootEl = rootRef.current;
    if (!rootEl) return;
    const rootRect = rootEl.getBoundingClientRect();
    setStageWidth(rootRect.width);

    const centers: Record<string, number> = {};
    for (const sec of sections) {
      const btn = triggerRefs.current[sec.id];
      if (btn) {
        const bRect = btn.getBoundingClientRect();
        centers[sec.id] = bRect.left - rootRect.left + bRect.width / 2;
      }
    }
    setTriggerCenters(centers);
  }, [sections]);

  useEffect(() => {
    const rootEl = rootRef.current;
    if (!rootEl || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      measureGeometry();
    });
    ro.observe(rootEl);
    return () => ro.disconnect();
  }, [measureGeometry]);

  useEffect(() => {
    const el = measureRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((entries) => {
      const h = entries[0]?.contentRect.height;
      if (typeof h === "number" && h > 40) {
        setMeasuredHeight(Math.ceil(h));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [activeMenu]);

  const activeIndex = useMemo(
    () => sections.findIndex((s) => s.id === activeMenu),
    [sections, activeMenu],
  );
  const activeSection = activeIndex >= 0 ? sections[activeIndex] ?? null : null;

  const activateSection = useCallback(
    (nextId: MegaMenuId) => {
      if (disabled) return;
      clearCloseTimer();
      const nextIdx = sections.findIndex((s) => s.id === nextId);
      if (nextIdx >= 0 && activeMenu !== null && nextIdx !== prevIndexRef.current) {
        setDirection(nextIdx > prevIndexRef.current ? 1 : -1);
      }
      if (nextIdx >= 0) {
        prevIndexRef.current = nextIdx;
      }
      measureGeometry();
      setActiveMenu(nextId);
    },
    [activeMenu, clearCloseTimer, disabled, measureGeometry, sections, setActiveMenu],
  );

  const handleTriggerKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, idx: number) => {
      if (disabled || sections.length === 0) return;

      if (e.key === "ArrowRight") {
        e.preventDefault();
        const nextIdx = (idx + 1) % sections.length;
        const target = sections[nextIdx];
        if (target) {
          activateSection(target.id);
          triggerRefs.current[target.id]?.focus();
        }
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        const nextIdx = (idx - 1 + sections.length) % sections.length;
        const target = sections[nextIdx];
        if (target) {
          activateSection(target.id);
          triggerRefs.current[target.id]?.focus();
        }
        return;
      }
      if (e.key === "ArrowDown") {
        e.preventDefault();
        const current = sections[idx];
        if (current) {
          if (activeMenu !== current.id) activateSection(current.id);
          requestAnimationFrame(() => panelFirstLinkRef.current?.focus());
        }
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setActiveMenu(null);
      }
    },
    [activateSection, activeMenu, disabled, sections, setActiveMenu],
  );

  const handleContainerBlur = useCallback(
    (e: FocusEvent<HTMLDivElement>) => {
      const nextTarget = e.relatedTarget as Node | null;
      if (nextTarget && rootRef.current?.contains(nextTarget)) return;
      setActiveMenu(null);
    },
    [setActiveMenu],
  );

  const handleContainerKeyDown = useCallback(
    (e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key === "Escape" && activeMenu !== null) {
        e.preventDefault();
        const restoreId = activeMenu;
        setActiveMenu(null);
        triggerRefs.current[restoreId]?.focus();
      }
    },
    [activeMenu, setActiveMenu],
  );

  const handleItemSelect = useCallback(
    (item: MegaNavItem, section: MegaNavSection) => {
      if (disabled) return;
      selectSeqRef.current += 1;
      setSelectedNotice({
        section: section.label,
        title: item.title,
        seq: selectSeqRef.current,
      });
      onSelectItem?.(item, section);
    },
    [disabled, onSelectItem],
  );

  const effectiveState =
    state !== "ready" ? state : sections.length === 0 ? "empty" : "ready";

  if (effectiveState !== "ready") {
    return (
      <ProShell className={className}>
        <ProStateView
          kind={effectiveState}
          title={
            effectiveState === "loading"
              ? "Loading navigation graph…"
              : effectiveState === "error"
                ? "Navigation menu failed to mount"
                : "No navigation sections"
          }
          detail={
            effectiveState === "error"
              ? "Unable to hydrate mega menu routes."
              : effectiveState === "empty"
                ? "Pass one or more sections to configure the mega nav."
                : undefined
          }
          onRetry={onRetry}
        />
      </ProShell>
    );
  }

  const horizontalMargin = 12;
  const maxAvailableWidth = Math.max(240, stageWidth - horizontalMargin * 2);
  const popoverWidth = activeSection
    ? Math.min(activeSection.preferredWidth, maxAvailableWidth)
    : 360;

  const activeCenter =
    activeSection && triggerCenters[activeSection.id] !== undefined
      ? triggerCenters[activeSection.id]
      : stageWidth / 2;

  const popoverLeft = Math.max(
    horizontalMargin,
    Math.min(
      stageWidth - popoverWidth - horizontalMargin,
      activeCenter - popoverWidth / 2,
    ),
  );
  const caretLeft = Math.max(
    24,
    Math.min(popoverWidth - 24, activeCenter - popoverLeft),
  );

  return (
    <ProShell
      className={`@container flex h-full min-h-[340px] max-w-full flex-col ${
        disabled ? "pointer-events-none opacity-60" : ""
      } ${className}`}
    >
      <div
        ref={rootRef}
        onMouseLeave={scheduleClose}
        onBlur={handleContainerBlur}
        onKeyDown={handleContainerKeyDown}
        className="relative flex flex-1 flex-col"
      >
        {/* Top Clean Navigation Bar */}
        <header className="relative z-20 flex shrink-0 items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)]/80 px-2.5 py-2 @[460px]:px-4">
          <div className="hidden shrink-0 items-center gap-1.5 @[520px]:flex">
            <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent)]" />
            <span className="text-[12px] font-semibold tracking-tight text-[var(--fg)]">
              Nudge
            </span>
          </div>

          <nav
            aria-label="Primary Mega Navigation"
            className="mx-auto flex items-center gap-0.5 @[420px]:gap-1"
          >
            {sections.map((section, idx) => {
              const isOpen = activeMenu === section.id;
              return (
                <button
                  key={section.id}
                  ref={(el) => {
                    triggerRefs.current[section.id] = el;
                  }}
                  type="button"
                  disabled={disabled}
                  aria-expanded={isOpen}
                  aria-controls={`${uid}-viewport`}
                  onMouseEnter={() => activateSection(section.id)}
                  onFocus={() => activateSection(section.id)}
                  onClick={() =>
                    isOpen ? setActiveMenu(null) : activateSection(section.id)
                  }
                  onKeyDown={(e) => handleTriggerKeyDown(e, idx)}
                  className={`relative inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-medium transition-colors @[420px]:px-3 @[420px]:text-[12px] ${
                    isOpen
                      ? "text-[var(--fg)]"
                      : "text-[var(--muted)] hover:text-[var(--fg)]"
                  }`}
                >
                  {isOpen && (
                    <motion.span
                      layoutId={`${uid}-nav-pill`}
                      transition={snappy}
                      className="absolute inset-0 rounded-full border border-[var(--border-hi)] bg-[var(--surface)]"
                    />
                  )}
                  <span className="relative z-10">{section.label}</span>
                  <ChevronDown
                    size={11}
                    aria-hidden="true"
                    className={`relative z-10 transition-transform duration-200 ${
                      isOpen
                        ? "rotate-180 text-[var(--accent)]"
                        : "text-[var(--muted-2)]"
                    }`}
                  />
                </button>
              );
            })}
          </nav>

          <span className="hidden shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 font-mono text-[9.5px] text-[var(--muted)] @[560px]:inline-flex">
            Esc
          </span>
        </header>

        {/* Stage Canvas + Shared Morphing Viewport Popover */}
        <div className="dot-grid-bg relative flex-1 overflow-hidden p-3">
          {/* Ambient Background Copy visible when popover is dismissed */}
          <div className="flex h-full min-h-[248px] flex-col items-center justify-end pb-2 text-center">
            <AnimatePresence mode="wait" initial={false}>
              {selectedNotice ? (
                <motion.div
                  key={selectedNotice.seq}
                  initial={reduced ? { opacity: 1 } : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduced ? { opacity: 0 } : { opacity: 0, y: -6 }}
                  transition={snappy}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-hi)] bg-[var(--surface)]/90 px-3 py-1 text-[11px] text-[var(--fg-2)] shadow-sm backdrop-blur-sm"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />
                  <span>
                    {selectedNotice.section} /{" "}
                    <strong className="font-semibold text-[var(--fg)]">
                      {selectedNotice.title}
                    </strong>
                  </span>
                </motion.div>
              ) : (
                <p className="font-mono text-[10px] text-[var(--muted)]">
                  Hover or focus triggers to morph shared viewport
                </p>
              )}
            </AnimatePresence>
          </div>

          {/* ONE Shared Morphing Spring Popover Viewport */}
          <AnimatePresence>
            {activeSection && (
              <motion.div
                id={`${uid}-viewport`}
                role="region"
                aria-label={`${activeSection.label} menu`}
                onMouseEnter={clearCloseTimer}
                onMouseLeave={scheduleClose}
                initial={
                  reduced
                    ? { opacity: 1, left: popoverLeft, width: popoverWidth }
                    : {
                        opacity: 0,
                        y: -8,
                        scale: 0.97,
                        left: popoverLeft,
                        width: popoverWidth,
                      }
                }
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  left: popoverLeft,
                  width: popoverWidth,
                }}
                exit={
                  reduced
                    ? { opacity: 0 }
                    : { opacity: 0, y: -6, scale: 0.97 }
                }
                transition={fluid}
                style={{ top: 10 }}
                className="absolute z-30 origin-top"
              >
                {/* Sliding Directional Caret Pointer */}
                <motion.span
                  aria-hidden="true"
                  animate={{ left: caretLeft - 5 }}
                  transition={spring}
                  className="pointer-events-none absolute -top-[5px] z-20 h-2.5 w-2.5 rotate-45 border-t border-l border-[var(--border-hi)] bg-[var(--surface)]"
                />

                {/* Smoothly Morphing Height Surface */}
                <motion.div
                  animate={{ height: measuredHeight }}
                  transition={fluid}
                  className="relative overflow-hidden rounded-2xl border border-[var(--border-hi)] bg-[var(--surface)] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)]"
                >
                  <div ref={measureRef} className="relative w-full">
                    <AnimatePresence
                      mode="popLayout"
                      initial={false}
                      custom={direction}
                    >
                      <motion.div
                        key={activeSection.id}
                        custom={direction}
                        initial={
                          reduced
                            ? { opacity: 1 }
                            : { opacity: 0, x: direction * 30 }
                        }
                        animate={{ opacity: 1, x: 0 }}
                        exit={
                          reduced
                            ? { opacity: 0 }
                            : { opacity: 0, x: direction * -30 }
                        }
                        transition={spring}
                        className="w-full p-2.5"
                      >
                        {activeSection.statusIndicator && (
                          <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] px-2.5 py-1.5 text-[10.5px]">
                            <span className="flex items-center gap-1.5 font-medium text-emerald-500">
                              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                              {activeSection.statusIndicator.label}
                            </span>
                            <span className="font-mono text-[9.5px] text-emerald-500/90">
                              {activeSection.statusIndicator.metric}
                            </span>
                          </div>
                        )}

                        <div
                          className={`grid gap-1 ${
                            activeSection.columns === 2 && popoverWidth >= 380
                              ? "grid-cols-2"
                              : "grid-cols-1"
                          }`}
                        >
                          {activeSection.items.map((item, itemIdx) => (
                            <button
                              key={item.id}
                              ref={itemIdx === 0 ? panelFirstLinkRef : undefined}
                              type="button"
                              onClick={() =>
                                handleItemSelect(item, activeSection)
                              }
                              className="group flex items-start gap-2.5 rounded-xl p-2 text-left transition-colors hover:bg-[var(--surface-2)] focus-visible:bg-[var(--surface-2)] focus-visible:outline-none"
                            >
                              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-2)] text-[var(--fg-2)] transition-colors group-hover:border-[var(--accent)]/40 group-hover:bg-[var(--accent-soft)] group-hover:text-[var(--accent)]">
                                {renderNavIcon(item.iconName, 14)}
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center gap-1.5">
                                  <span className="truncate text-[11.5px] font-semibold text-[var(--fg)]">
                                    {item.title}
                                  </span>
                                  {item.badge && (
                                    <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-1.5 py-px font-mono text-[8.5px] font-semibold text-[var(--accent)]">
                                      {item.badge}
                                    </span>
                                  )}
                                  <ArrowUpRight
                                    size={11}
                                    aria-hidden="true"
                                    className="ml-auto shrink-0 text-[var(--muted-2)] opacity-0 transition-opacity group-hover:opacity-100"
                                  />
                                </span>
                                <span className="mt-0.5 block line-clamp-2 text-[10.5px] leading-snug text-[var(--muted)]">
                                  {item.description}
                                </span>
                              </span>
                              {item.shortcut && (
                                <kbd className="mt-0.5 hidden shrink-0 rounded border border-[var(--border)] bg-[var(--surface-2)] px-1 py-0.5 font-mono text-[8.5px] text-[var(--muted)] @[420px]:inline">
                                  {item.shortcut}
                                </kbd>
                              )}
                            </button>
                          ))}
                        </div>

                        {/* Panel Structured Footer */}
                        <div className="mt-2 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-2 px-1 text-[10px] text-[var(--muted)]">
                          <span className="truncate">
                            {activeSection.footerNote}
                          </span>
                          <span className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 font-mono text-[9px] text-[var(--fg-2)]">
                            {activeSection.footerPill}
                          </span>
                        </div>
                      </motion.div>
                    </AnimatePresence>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </ProShell>
  );
}

export default ProMorphingMegaNav;
