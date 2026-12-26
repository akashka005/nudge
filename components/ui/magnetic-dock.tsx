"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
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
  Bookmark,
  Check,
  Grid2X2,
  Home,
  Moon,
  Palette,
  Search,
  Sparkles,
  Sun,
  Volume2,
  VolumeX,
} from "lucide-react";
import { playSound } from "./ui-sound";

export interface AccentPreset {
  id: string;
  name: string;
  hex: string;
  soft: string;
}

export const ACCENT_PRESETS: readonly AccentPreset[] = [
  {
    id: "tangerine",
    name: "Tangerine",
    hex: "#F75001",
    soft: "rgba(247, 80, 1, 0.14)",
  },
  {
    id: "cobalt",
    name: "Cobalt",
    hex: "#1A73F2",
    soft: "rgba(26, 115, 242, 0.14)",
  },
  {
    id: "emerald",
    name: "Emerald",
    hex: "#34C759",
    soft: "rgba(52, 199, 89, 0.14)",
  },
  {
    id: "violet",
    name: "Violet",
    hex: "#AF52DE",
    soft: "rgba(175, 82, 222, 0.14)",
  },
  {
    id: "crimson",
    name: "Crimson",
    hex: "#FF3B30",
    soft: "rgba(255, 59, 48, 0.14)",
  },
  {
    id: "monochrome",
    name: "Monochrome",
    hex: "#e4e4e7",
    soft: "rgba(228, 228, 231, 0.12)",
  },
] as const;

const ACCENT_STORAGE_KEY = "nudge-accent";
let fallbackAccentId: string | null = null;

function readStoredAccentId(): string {
  if (fallbackAccentId !== null) return fallbackAccentId;
  if (typeof window === "undefined") return ACCENT_PRESETS[0].id;
  try {
    return window.localStorage.getItem(ACCENT_STORAGE_KEY) || ACCENT_PRESETS[0].id;
  } catch {
    return ACCENT_PRESETS[0].id;
  }
}

function subscribeAccent(notify: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", notify);
  window.addEventListener(ACCENT_STORAGE_KEY, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(ACCENT_STORAGE_KEY, notify);
  };
}

function persistAccent(preset: AccentPreset) {
  if (typeof document !== "undefined") {
    document.documentElement.style.setProperty("--accent", preset.hex);
    document.documentElement.style.setProperty(
      "--accent-fg",
      preset.id === "monochrome" ? "#09090b" : "#ffffff",
    );
    document.documentElement.style.setProperty("--accent-soft", preset.soft);
    document.documentElement.style.setProperty(
      "--accent-glow",
      preset.soft.replace(/0\.\d+\)$/, "0.38)"),
    );
  }
  try {
    window.localStorage.setItem(ACCENT_STORAGE_KEY, preset.id);
    fallbackAccentId = null;
  } catch {
    fallbackAccentId = preset.id;
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(ACCENT_STORAGE_KEY));
  }
}

function subscribeCompact(notify: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mq = window.matchMedia("(max-width: 520px)");
  mq.addEventListener("change", notify);
  return () => mq.removeEventListener("change", notify);
}

function readCompact(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(max-width: 520px)").matches;
}

interface DockIconProps {
  mouseX: MotionValue<number>;
  label: string;
  shortcut?: string;
  href?: string;
  onClick?: () => void;
  active?: boolean;
  ariaPressed?: boolean;
  ariaExpanded?: boolean;
  badge?: number;
  badgeLightText?: boolean;
  compact: boolean;
  reducedMotion: boolean;
  children: ReactNode;
}

function DockIcon({
  mouseX,
  label,
  shortcut,
  href,
  onClick,
  active = false,
  ariaPressed,
  ariaExpanded,
  badge,
  badgeLightText = true,
  compact,
  reducedMotion,
  children,
}: DockIconProps) {
  const itemRef = useRef<HTMLDivElement | null>(null);
  const [hovered, setHovered] = useState(false);

  const baseSize = compact ? 32 : 40;
  const maxSize = reducedMotion ? baseSize : compact ? 40 : 56;
  const reach = compact ? 84 : 120;

  const rawSize = useTransform(mouseX, (val) => {
    if (reducedMotion || !Number.isFinite(val)) return baseSize;
    const bounds = itemRef.current?.getBoundingClientRect();
    if (!bounds) return baseSize;
    const dist = Math.abs(val - (bounds.left + bounds.width / 2));
    if (dist >= reach) return baseSize;
    const ratio = 1 - dist / reach;
    return baseSize + (maxSize - baseSize) * ratio;
  });

  const size = useSpring(rawSize, {
    mass: 0.12,
    stiffness: 260,
    damping: 18,
  });

  useEffect(() => {
    rawSize.set(baseSize);
  }, [baseSize, reducedMotion, rawSize]);

  const interactiveClass = `relative flex h-full w-full items-center justify-center rounded-full border transition-colors ${
    active
      ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--fg)]"
      : "border-transparent bg-[var(--surface-2)] text-[var(--muted)] hover:border-[var(--border-hi)] hover:bg-[var(--surface-3)] hover:text-[var(--fg)]"
  }`;

  const tooltip = (
    <AnimatePresence>
      {hovered && (
        <motion.span
          role="tooltip"
          initial={{ opacity: 0, y: 6, scale: 0.92 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 4, scale: 0.94 }}
          transition={{ duration: reducedMotion ? 0.01 : 0.14 }}
          className="pointer-events-none absolute -top-10 left-1/2 z-50 inline-flex -translate-x-1/2 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-hi)] bg-[var(--surface-3)] px-2.5 py-1 text-[11px] font-medium text-[var(--fg)] shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
        >
          <span>{label}</span>
          {shortcut && (
            <kbd className="rounded border border-[var(--border)] bg-[var(--surface)] px-1 py-0.5 font-mono text-[9.5px] text-[var(--muted)]">
              {shortcut}
            </kbd>
          )}
        </motion.span>
      )}
    </AnimatePresence>
  );

  const badgeEl =
    typeof badge === "number" && badge > 0 ? (
      <span
        aria-label={`${badge} saved`}
        className={`pointer-events-none absolute -right-0.5 -top-0.5 flex min-w-[16px] items-center justify-center rounded-full px-1 py-px font-mono text-[9.5px] font-semibold leading-none shadow-sm ${
          badgeLightText ? "text-white" : "text-zinc-950"
        }`}
        style={{ background: "var(--accent)" }}
      >
        {badge > 99 ? "99+" : badge}
      </span>
    ) : null;

  return (
    <motion.div
      ref={itemRef}
      style={{ width: size, height: size }}
      className="relative flex shrink-0 items-center justify-center"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {tooltip}
      {href ? (
        <a
          href={href}
          aria-label={label}
          onClick={onClick}
          onFocus={() => setHovered(true)}
          onBlur={() => setHovered(false)}
          className={interactiveClass}
        >
          {children}
          {badgeEl}
        </a>
      ) : (
        <button
          type="button"
          aria-label={label}
          aria-pressed={ariaPressed}
          aria-expanded={ariaExpanded}
          onClick={onClick}
          onFocus={() => setHovered(true)}
          onBlur={() => setHovered(false)}
          className={interactiveClass}
        >
          {children}
          {badgeEl}
        </button>
      )}
    </motion.div>
  );
}

export interface MagneticDockProps {
  savedCount?: number;
  muted?: boolean;
  reducedMotion?: boolean;
  onAll: () => void;
  onSearch: () => void;
  onSaved: () => void;
  onToggleSound: () => void;
  onToggleMotion: () => void;
  onTheme: () => void;
}

export function MagneticDock({
  savedCount = 0,
  muted = false,
  reducedMotion = false,
  onAll,
  onSearch,
  onSaved,
  onToggleSound,
  onToggleMotion,
  onTheme,
}: MagneticDockProps) {
  const mouseX = useMotionValue<number>(Infinity);
  const dockRef = useRef<HTMLDivElement | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const storedAccentId = useSyncExternalStore(
    subscribeAccent,
    readStoredAccentId,
    () => ACCENT_PRESETS[0].id,
  );
  const compact = useSyncExternalStore(
    subscribeCompact,
    readCompact,
    () => false,
  );

  const activeAccent =
    ACCENT_PRESETS.find((preset) => preset.id === storedAccentId) ??
    ACCENT_PRESETS[0];

  // Apply persisted accent CSS tokens to root document element
  useEffect(() => {
    document.documentElement.style.setProperty("--accent", activeAccent.hex);
    document.documentElement.style.setProperty(
      "--accent-soft",
      activeAccent.soft,
    );
  }, [activeAccent]);

  // Dismiss accent popover on outside click or Escape
  useEffect(() => {
    if (!paletteOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (dockRef.current && target && !dockRef.current.contains(target)) {
        setPaletteOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setPaletteOpen(false);
      }
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [paletteOpen]);

  const iconSize = compact ? 15 : 17;

  return (
    <div
      ref={dockRef}
      className="fixed bottom-4 left-1/2 z-40 max-w-[calc(100vw-24px)] -translate-x-1/2"
    >
      {/* Live Accent Theme Customizer Popover */}
      <AnimatePresence>
        {paletteOpen && (
          <motion.div
            role="dialog"
            aria-label="Accent color customizer"
            initial={{ opacity: 0, y: 10, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={
              reducedMotion
                ? { duration: 0.01 }
                : { type: "spring", stiffness: 420, damping: 28 }
            }
            className="absolute bottom-full left-1/2 mb-3 w-[min(296px,calc(100vw-28px))] -translate-x-1/2 rounded-2xl border border-[var(--border-hi)] bg-[var(--pill-bg)] p-3 shadow-[0_20px_60px_-14px_rgba(0,0,0,0.72)] backdrop-blur-2xl"
          >
            <div className="mb-2.5 flex items-center justify-between px-0.5">
              <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-[var(--muted)]">
                Accent Theme
              </span>
              <span className="font-mono text-[11px] font-medium text-[var(--fg)]">
                {activeAccent.name}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {ACCENT_PRESETS.map((preset) => {
                const isSelected = preset.id === activeAccent.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      persistAccent(preset);
                      playSound("glint");
                    }}
                    className={`flex items-center gap-2 rounded-xl border px-2 py-1.5 text-left transition-colors ${
                      isSelected
                        ? "border-[var(--border-hi)] bg-[var(--surface-3)] text-[var(--fg)]"
                        : "border-transparent bg-[var(--surface-2)] text-[var(--muted)] hover:border-[var(--border)] hover:text-[var(--fg)]"
                    }`}
                  >
                    <span
                      className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-white/20"
                      style={{ background: preset.hex }}
                    >
                      {isSelected && (
                        <Check
                          size={10}
                          strokeWidth={3}
                          className={
                            preset.id === "monochrome"
                              ? "text-zinc-950"
                              : "text-white"
                          }
                        />
                      )}
                    </span>
                    <span className="truncate text-[11px] font-medium">
                      {preset.name}
                    </span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating macOS-Style Magnification Dock */}
      <nav
        aria-label="Quick dock"
        onMouseMove={(event) => {
          if (!reducedMotion) mouseX.set(event.clientX);
        }}
        onMouseLeave={() => mouseX.set(Infinity)}
        className="flex items-end gap-1 rounded-full border border-[var(--border-hi)] bg-[var(--pill-bg)] px-1.5 py-1.5 shadow-[0_18px_48px_-12px_rgba(0,0,0,0.68)] backdrop-blur-2xl sm:gap-1.5 sm:px-2 sm:py-2"
      >
        <DockIcon
          mouseX={mouseX}
          label="Home"
          href="#top"
          onClick={() => playSound("tick")}
          compact={compact}
          reducedMotion={reducedMotion}
        >
          <Home size={iconSize} />
        </DockIcon>

        <DockIcon
          mouseX={mouseX}
          label="Showcase"
          href="#bento"
          onClick={() => playSound("tick")}
          compact={compact}
          reducedMotion={reducedMotion}
        >
          <Sparkles size={iconSize} />
        </DockIcon>

        <DockIcon
          mouseX={mouseX}
          label="All Components"
          onClick={() => {
            playSound("tick");
            onAll();
          }}
          compact={compact}
          reducedMotion={reducedMotion}
        >
          <Grid2X2 size={iconSize} />
        </DockIcon>

        <DockIcon
          mouseX={mouseX}
          label="Search"
          shortcut="⌘K"
          onClick={() => {
            playSound("tick");
            onSearch();
          }}
          compact={compact}
          reducedMotion={reducedMotion}
        >
          <Search size={iconSize} />
        </DockIcon>

        <DockIcon
          mouseX={mouseX}
          label="Saved"
          badge={savedCount}
          badgeLightText={activeAccent.id !== "monochrome"}
          onClick={() => {
            playSound("tick");
            onSaved();
          }}
          compact={compact}
          reducedMotion={reducedMotion}
        >
          <Bookmark size={iconSize} />
        </DockIcon>

        {/* Divider */}
        <span
          aria-hidden="true"
          className="mx-0.5 mb-2 h-5 w-px shrink-0 bg-[var(--border-hi)] sm:h-6"
        />

        {/* Accent Theme Customizer */}
        <DockIcon
          mouseX={mouseX}
          label="Accent Theme"
          active={paletteOpen}
          ariaExpanded={paletteOpen}
          onClick={() => {
            playSound("tick");
            setPaletteOpen((open) => !open);
          }}
          compact={compact}
          reducedMotion={reducedMotion}
        >
          <span className="relative flex items-center justify-center">
            <Palette size={iconSize} />
            <span
              aria-hidden="true"
              className="absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full ring-2 ring-[var(--surface-2)]"
              style={{ background: activeAccent.hex }}
            />
          </span>
        </DockIcon>

        {/* Reduced Motion Toggle */}
        <DockIcon
          mouseX={mouseX}
          label={reducedMotion ? "Reduced Motion: On" : "Reduced Motion: Off"}
          active={reducedMotion}
          ariaPressed={reducedMotion}
          onClick={() => {
            playSound("clack");
            onToggleMotion();
          }}
          compact={compact}
          reducedMotion={reducedMotion}
        >
          <Activity size={iconSize} />
        </DockIcon>

        {/* Sound Toggle */}
        <DockIcon
          mouseX={mouseX}
          label={muted ? "Sound: Muted" : "Sound: On"}
          ariaPressed={!muted}
          onClick={onToggleSound}
          compact={compact}
          reducedMotion={reducedMotion}
        >
          {muted ? <VolumeX size={iconSize} /> : <Volume2 size={iconSize} />}
        </DockIcon>

        {/* Dark / Light Theme Toggle */}
        <DockIcon
          mouseX={mouseX}
          label="Toggle Theme"
          onClick={() => {
            playSound("clack");
            onTheme();
          }}
          compact={compact}
          reducedMotion={reducedMotion}
        >
          <Sun
            size={iconSize}
            className="hidden [html[data-theme=dark]_&]:block"
          />
          <Moon
            size={iconSize}
            className="block [html[data-theme=dark]_&]:hidden"
          />
        </DockIcon>
      </nav>
    </div>
  );
}
