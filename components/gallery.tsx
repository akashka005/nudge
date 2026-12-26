"use client";

import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import {
  ArrowUp,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Circle,
  Code2,
  Copy,
  Grid2X2,
  Hand,
  Keyboard,
  Layers,
  List,
  ListFilter,
  Mouse,
  MousePointer2,
  MousePointerClick,
  MoveHorizontal,
  Orbit,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { categories, entries, type Category, type Entry } from "./catalog";
import { Showcase } from "./showcase";
import { RareFlower } from "./ui/rare-flower";
import { GooeyNav } from "./ui/gooey-nav";
import { ScrollProgress } from "./ui/scroll-progress";
import { SpotlightCard } from "./ui/spotlight-card";
import { MagneticDock } from "./ui/magnetic-dock";
import {
  getSoundsMuted,
  playSound,
  setSoundsMuted,
  subscribeSoundMute,
} from "./ui/ui-sound";
import { StudioModal } from "./studio/studio-modal";
import { CommandPalette, type QuickAction } from "./studio/command-palette";
import { LiveTour } from "./studio/live-tour";

const catIcons = [Grid2X2, Circle, Hand, Orbit, Layers];
const gestures = {
  Hover: MousePointer2,
  Press: MousePointerClick,
  Drag: MoveHorizontal,
  Type: Keyboard,
  Scroll: Mouse,
  Auto: Play,
};

const groups = [...new Set(entries.map((item) => item.group || "Originals"))];
const groupCounts = groups.reduce<Record<string, number>>((acc, g) => {
  acc[g] = entries.filter((e) => (e.group || "Originals") === g).length;
  return acc;
}, {});
const marqueeGroups = groups.map((name) => ({ name, count: groupCounts[name] }));

const pageSize = 15;
const actionsGroup = "Buttons & actions";
const isAction = (item: Entry) =>
  item.group === actionsGroup || [251, 252, 253].includes(item.number || 0);
const actionDemos = entries.filter(isAction);

const savedKey = "nudge-saved";
let temporary: string | null = null;

function readSaved() {
  if (temporary !== null) return temporary;
  try {
    return localStorage.getItem(savedKey) || "[]";
  } catch {
    return "[]";
  }
}

function subscribeSaved(notify: () => void) {
  window.addEventListener("storage", notify);
  window.addEventListener(savedKey, notify);
  return () => {
    window.removeEventListener("storage", notify);
    window.removeEventListener(savedKey, notify);
  };
}

function useBookmarks() {
  const snapshot = useSyncExternalStore(subscribeSaved, readSaved, () => "[]");
  let saved: string[] = [];
  try {
    const ids = JSON.parse(snapshot);
    if (Array.isArray(ids)) {
      saved = entries
        .map((item) => item.slug)
        .filter((id) => ids.includes(id));
    }
  } catch {
    /* Ignore malformed browser storage. */
  }
  function bookmark(id: string) {
    const adding = !saved.includes(id);
    const next = JSON.stringify(
      adding ? [...saved, id] : saved.filter((v) => v !== id),
    );
    try {
      localStorage.setItem(savedKey, next);
      temporary = null;
    } catch {
      temporary = next;
    }
    playSound(adding ? "pop" : "clack");
    window.dispatchEvent(new Event(savedKey));
  }
  return { saved, bookmark };
}

function Preview({ entry }: { entry: Entry }) {
  return (
    <div
      data-preview={entry.slug}
      className={"demo " + entry.tone + (entry.number ? " example" : "")}
    >
      <Suspense
        fallback={
          <span className="font-mono text-xs text-[var(--muted)]">
            Loading…
          </span>
        }
      >
        <entry.Preview />
      </Suspense>
    </div>
  );
}

function About() {
  return (
    <div className="p-6 sm:p-8">
      <span className="font-mono text-[11.5px] text-[var(--accent)]">
        [ABOUT NUDGE]
      </span>
      <h2
        id="modal-title"
        className="mt-1.5 text-2xl font-semibold tracking-[-0.035em] text-[var(--fg)] sm:text-3xl"
      >
        Nudge Interactive Studio
      </h2>
      <p className="mt-3 text-[14.5px] leading-relaxed text-[var(--muted)]">
        A free, open-source library of {entries.length} interactive React
        components built with Tailwind CSS 4 and Motion. Built so designers,
        engineers, and AI builders alike can test, tune, and ship tactile
        interfaces immediately.
      </p>
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
          <h3 className="text-[14px] font-semibold text-[var(--fg)]">
            Copy TSX or AI Prompt
          </h3>
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--muted)]">
            Copy any component directly from its card, or open it in the
            responsive Studio to test viewports and grab a ready-to-paste AI
            integration prompt.
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface-2)] p-4">
          <h3 className="text-[14px] font-semibold text-[var(--fg)]">
            Shortcuts & Customization
          </h3>
          <p className="mt-1 text-[13px] leading-relaxed text-[var(--muted)]">
            Press <kbd className="font-mono text-[var(--fg)]">⌘K</kbd> or{" "}
            <kbd className="font-mono text-[var(--fg)]">/</kbd> anytime to open
            the Command Palette, and use the floating dock below to switch live
            accent themes, motion, or audio.
          </p>
        </div>
      </div>
    </div>
  );
}

type Panel = Entry | "about" | "demo" | "find";

export default function Gallery() {
  const [tierFilter, setTierFilter] = useState<"all" | "premium" | "free">("all");
  const [group, setGroup] = useState("");
  const [page, setPage] = useState(0);
  const [category, setCategory] = useState<Category>("All");
  const { saved, bookmark } = useBookmarks();
  const [onlySaved, setOnlySaved] = useState(false);
  const [query, setQuery] = useState("");
  const [list, setList] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [initialCode, setInitialCode] = useState(false);

  const muted = useSyncExternalStore(
    subscribeSoundMute,
    getSoundsMuted,
    () => false,
  );
  const dialog = useRef<HTMLDialogElement>(null);
  const main = useRef<HTMLElement>(null);

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (dialog.current?.open) return;
      if (
        ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") ||
        (event.key === "/" &&
          !(
            event.target instanceof HTMLElement &&
            event.target.closest("input,textarea,select,[contenteditable]")
          ))
      ) {
        event.preventDefault();
        setPanel("find");
        dialog.current?.showModal();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  function theme() {
    const root = document.documentElement;
    root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
    try {
      localStorage.setItem("nudge-theme", root.dataset.theme);
    } catch {}
  }

  function toggleSound() {
    const next = !muted;
    setSoundsMuted(next);
    if (!next) playSound("sparkle", true);
  }

  function openPanel(item: Panel, code = false) {
    setInitialCode(code);
    setPanel(item);
    if (!dialog.current?.open) dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }

  function clear() {
    setPage(0);
    setTierFilter("all");
    setGroup("");
    setCategory("All");
    setOnlySaved(false);
    setQuery("");
  }

  function browse(target: string, savedOnly = false) {
    clear();
    setGroup(target);
    setOnlySaved(savedOnly);
    main.current?.scrollIntoView({
      behavior: reducedMotion ? "instant" : "smooth",
    });
  }

  async function quickCopyCard(item: Entry) {
    try {
      const url =
        item.tier === "premium"
          ? "/api/premium/source/" + item.slug
          : "/source/" + item.slug;
      const res = await fetch(url);
      if (!res.ok) throw new Error();
      const src = await res.text();
      await navigator.clipboard.writeText(src);
      setCopiedSlug(item.slug);
      playSound("confirm");
      setTimeout(() => {
        setCopiedSlug((prev) => (prev === item.slug ? null : prev));
      }, 1900);
    } catch {
      openPanel(item, true);
    }
  }

  const premiumCount = entries.filter((e) => e.tier === "premium").length;
  const freeCount = entries.length - premiumCount;

  const normalized = query.toLowerCase().trim();
  const visible = entries.filter(
    (item) =>
      (tierFilter === "all" ||
        (tierFilter === "premium"
          ? item.tier === "premium"
          : item.tier !== "premium")) &&
      (category === "All" || item.category === category) &&
      (!group ||
        (item.group || "Originals") === group ||
        (group === actionsGroup && isAction(item))) &&
      (!onlySaved || saved.includes(item.slug)) &&
      normalized
        .split(/\s+/)
        .every((term) =>
          [
            item.name,
            item.category,
            item.gesture,
            item.description,
            item.group,
            item.slug,
            item.number,
          ]
            .join(" ")
            .toLowerCase()
            .includes(term),
        ),
  );

  const lastPage = Math.max(0, Math.ceil(visible.length / pageSize) - 1);
  const current = Math.min(page, lastPage);

  const go = (next: number) => {
    setPage(next);
    playSound("tick");
    main.current?.scrollIntoView({
      behavior: reducedMotion ? "instant" : "smooth",
    });
  };

  const gooeyItems = categories.map((cat, i) => {
    const Icon = catIcons[i];
    return {
      value: cat,
      label: cat,
      icon: <Icon size={14} strokeWidth={1.85} />,
    };
  });

  const paletteActions: QuickAction[] = useMemo(
    () => [
      {
        id: "tour",
        label: "Launch Interactive Live Tour",
        hint: "Auto-showcase",
        onRun: () => openPanel("demo"),
      },
      {
        id: "spring-lab",
        label: "Jump to Spring Physics Lab",
        hint: "Interactive tool",
        onRun: () => {
          dialog.current?.close();
          document
            .getElementById("physics-lab")
            ?.scrollIntoView({ behavior: "smooth" });
        },
      },
      {
        id: "saved",
        label: `View Saved Collection (${saved.length})`,
        hint: "Bookmarks",
        onRun: () => {
          dialog.current?.close();
          browse("", true);
        },
      },
      {
        id: "theme",
        label: "Toggle Dark / Light Theme",
        hint: "Appearance",
        onRun: () => {
          theme();
          playSound("clack");
        },
      },
      {
        id: "sound",
        label: muted ? "Enable UI Sound Effects" : "Mute UI Sound Effects",
        hint: "Web Audio",
        onRun: () => toggleSound(),
      },
      {
        id: "motion",
        label: reducedMotion
          ? "Restore Full Spring Animations"
          : "Enable Reduced Motion Mode",
        hint: "Accessibility",
        onRun: () => {
          setReducedMotion((v) => !v);
          playSound("tick");
        },
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [saved.length, muted, reducedMotion],
  );

  return (
    <MotionConfig reducedMotion={reducedMotion ? "always" : "user"}>
      <ScrollProgress />

      <Showcase
        count={entries.length}
        savedCount={saved.length}
        marqueeGroups={marqueeGroups}
        activeGroup={group}
        onSelectGroup={(g) => browse(g)}
        onLibrary={() => browse(actionsGroup)}
        onAll={() => browse("")}
        onDemo={() => openPanel("demo")}
        onTheme={theme}
        onSearch={() => openPanel("find")}
        onSaved={() => browse("", true)}
      />

      {/* RareUI Component Studio & Interactive Explorer */}
      <main className="mx-auto mt-20 w-full max-w-[1260px] px-4 sm:px-6">
        <section
          aria-label="Components"
          id="components"
          ref={main}
          className="scroll-mt-24"
        >
          {/* Studio Top Heading */}
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-6">
            <div>
              <div className="inline-flex items-center gap-2 font-mono text-[12px] text-[var(--accent)]">
                <Sparkles size={13} />
                <span>[COMPONENT STUDIO]</span>
              </div>
              <h2 className="mt-1.5 flex items-baseline gap-2.5 text-3xl font-semibold tracking-[-0.04em] text-[var(--fg)] sm:text-4xl">
                <span>
                  {onlySaved
                    ? "Saved collection"
                    : normalized
                      ? "Search results"
                      : group || "All components"}
                </span>
                <span className="font-mono text-base font-normal text-[var(--accent)]">
                  [{visible.length}]
                </span>
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setSidebarOpen((v) => !v);
                  playSound("tick");
                }}
                aria-label={sidebarOpen ? "Collapse sidebar" : "Expand sidebar"}
                className="hidden h-10 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[12.5px] font-medium text-[var(--muted)] transition-colors hover:border-[var(--border-hi)] hover:text-[var(--fg)] lg:inline-flex"
              >
                {sidebarOpen ? (
                  <PanelLeftClose size={15} />
                ) : (
                  <PanelLeftOpen size={15} />
                )}
                <span>{sidebarOpen ? "Hide index" : "Show index"}</span>
              </button>

              <label className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3.5 text-[13px] text-[var(--muted)] focus-within:border-[var(--border-hi)]">
                <Search size={15} />
                <input
                  type="search"
                  value={query}
                  placeholder="Filter components…"
                  aria-label="Filter components"
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setCategory("All");
                    setGroup("");
                    setPage(0);
                  }}
                  className="w-40 bg-transparent text-[var(--fg)] placeholder:text-[var(--muted)] focus:outline-none sm:w-48"
                />
              </label>

              <button
                type="button"
                title="Saved components"
                aria-label="Toggle saved filter"
                aria-pressed={onlySaved}
                onClick={() => {
                  playSound("tick");
                  browse("", !onlySaved);
                }}
                className={`flex h-10 w-10 items-center justify-center rounded-full border transition-colors ${
                  onlySaved
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg,#fff)]"
                    : "border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
                }`}
              >
                <Bookmark size={16} fill={onlySaved ? "currentColor" : "none"} />
              </button>

              {/* Grid / List View Switcher */}
              <div
                role="group"
                aria-label="Gallery layout"
                className="inline-flex h-10 items-center gap-0.5 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1"
              >
                <button
                  type="button"
                  aria-label="Grid view"
                  title="Grid view"
                  aria-pressed={!list}
                  onClick={() => {
                    setList(false);
                    playSound("tick");
                  }}
                  className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                    !list
                      ? "bg-[var(--surface-3)] text-[var(--fg)]"
                      : "text-[var(--muted)] hover:text-[var(--fg)]"
                  }`}
                >
                  <Grid2X2 size={15} />
                </button>
                <button
                  type="button"
                  aria-label="List view"
                  title="List view"
                  aria-pressed={list}
                  onClick={() => {
                    setList(true);
                    playSound("tick");
                  }}
                  className={`flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                    list
                      ? "bg-[var(--surface-3)] text-[var(--fg)]"
                      : "text-[var(--muted)] hover:text-[var(--fg)]"
                  }`}
                >
                  <List size={16} />
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-6">
            {/* RareUI Collapsible Left Sidebar with Dashed Accent L-Connector */}
            {sidebarOpen && (
              <aside
                aria-label="Component groups"
                className="sticky top-20 hidden max-h-[calc(100vh-8rem)] w-[244px] shrink-0 flex-col overflow-hidden rounded-[24px] border border-[var(--border)] bg-[var(--surface)] lg:flex"
              >
                <div className="flex items-center justify-between border-b border-[var(--border)] px-4 py-3">
                  <div className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--fg)]">
                    <RareFlower className="h-4 w-4 text-[var(--accent)]" />
                    <span>Nudge</span>
                    <span className="text-[var(--muted-2)]">/</span>
                    <span className="text-[var(--muted)]">Index</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openPanel("find")}
                    className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--muted)] hover:text-[var(--fg)]"
                  >
                    ⌘K
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto p-3">
                  <div className="mb-2 px-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--muted-2)]">
                    Collections
                  </div>

                  <ul className="relative ml-2 space-y-0.5 border-l border-dashed border-[var(--border)] pl-3">
                    <li>
                      <button
                        type="button"
                        onClick={() => {
                          playSound("tick");
                          clear();
                        }}
                        className={`group relative flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition-colors ${
                          !group && !onlySaved
                            ? "bg-[var(--accent-soft)] font-medium text-[var(--fg)]"
                            : "text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
                        }`}
                      >
                        {!group && !onlySaved && (
                          <span
                            aria-hidden="true"
                            className="absolute -left-[13px] top-1/2 h-px w-3 -translate-y-1/2 border-t border-dashed border-[var(--accent)]"
                          />
                        )}
                        <span className="truncate">All components</span>
                        <span className="font-mono text-[10.5px] text-[var(--accent)]">
                          [{entries.length}]
                        </span>
                      </button>
                    </li>

                    {groups.map((g) => {
                      const active = group === g && !onlySaved;
                      return (
                        <li key={g}>
                          <button
                            type="button"
                            onClick={() => {
                              playSound("tick");
                              setGroup(g);
                              setOnlySaved(false);
                              setCategory("All");
                              setQuery("");
                              setPage(0);
                            }}
                            className={`group relative flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[12.5px] transition-colors ${
                              active
                                ? "bg-[var(--accent-soft)] font-medium text-[var(--fg)]"
                                : "text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
                            }`}
                          >
                            {active && (
                              <span
                                aria-hidden="true"
                                className="absolute -left-[13px] top-1/2 h-px w-3 -translate-y-1/2 border-t border-dashed border-[var(--accent)]"
                              />
                            )}
                            <span className="truncate">{g}</span>
                            <span
                              className={`font-mono text-[10.5px] ${
                                active
                                  ? "text-[var(--accent)]"
                                  : "text-[var(--muted-2)]"
                              }`}
                            >
                              [{groupCounts[g]}]
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </aside>
            )}

            {/* Right Main Gallery Grid */}
            <div className="min-w-0 flex-1">
              {/* GooeyNav Category Filter + Tier Filter + Mobile Group Selector */}
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div
                    role="group"
                    aria-label="Filter by tier"
                    className="inline-flex items-center gap-0.5 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1"
                  >
                    {(
                      [
                        { id: "all", label: `All [${entries.length}]` },
                        { id: "premium", label: `Unique [${premiumCount}]` },
                        { id: "free", label: `Core [${freeCount}]` },
                      ] as const
                    ).map((t) => {
                      const active = tierFilter === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setTierFilter(t.id);
                            setPage(0);
                            playSound("tick");
                          }}
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-mono text-[11.5px] font-medium transition-colors ${
                            active
                              ? "bg-[var(--accent)] text-[var(--accent-fg,#fff)]"
                              : "text-[var(--muted)] hover:text-[var(--fg)]"
                          }`}
                        >
                          {t.id === "premium" && <Sparkles size={11} />}
                          {t.label}
                        </button>
                      );
                    })}
                  </div>

                  <GooeyNav
                    items={gooeyItems}
                    value={category}
                    onChange={(val) => {
                      setCategory(val as Category);
                      setPage(0);
                    }}
                  />
                </div>

                <label className="inline-flex h-9 items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 text-[12.5px] text-[var(--muted)] lg:hidden">
                  <ListFilter size={14} />
                  <select
                    aria-label="Component group"
                    value={group}
                    onChange={(e) => {
                      setGroup(e.target.value);
                      setPage(0);
                      setCategory("All");
                      setQuery("");
                    }}
                    className="bg-transparent text-[var(--fg)] focus:outline-none"
                  >
                    <option value="">All groups ({entries.length})</option>
                    {groups.map((g) => (
                      <option key={g} value={g}>
                        {g} ({groupCounts[g]})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div aria-live="polite" className="sr-only">
                {visible.length} components
              </div>

              {/* Interactive Spotlight Component Wall */}
              <div
                className={
                  list
                    ? "grid grid-cols-1 gap-4"
                    : sidebarOpen
                      ? "grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3"
                      : "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
                }
              >
                <AnimatePresence initial={false} mode="popLayout">
                  {visible
                    .slice(current * pageSize, (current + 1) * pageSize)
                    .map((item) => {
                      const Mark = gestures[item.gesture];
                      const starred = saved.includes(item.slug);
                      const isCopied = copiedSlug === item.slug;
                      return (
                        <motion.div
                          key={item.slug}
                          layout="position"
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.98 }}
                          transition={{
                            duration: 0.28,
                            ease: [0.22, 1, 0.36, 1],
                          }}
                        >
                          <SpotlightCard
                            as="article"
                            className={`rounded-[24px] p-3 ${
                              list
                                ? "flex flex-col gap-5 sm:flex-row sm:items-center"
                                : "flex h-full flex-col"
                            }`}
                          >
                            <div
                              className={`relative z-10 ${
                                list
                                  ? "w-full sm:w-[340px] sm:shrink-0"
                                  : "w-full"
                              }`}
                            >
                              <Preview entry={item} />

                              {/* Floating Top Pill Controls: Studio Code, 1-Click Copy, Bookmark */}
                              <div className="pointer-events-none absolute inset-x-2.5 top-2.5 flex items-center justify-between gap-1.5">
                                <div className="pointer-events-auto flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    aria-label={
                                      "Inspect " + item.name + " in Studio"
                                    }
                                    title="Inspect & AI Prompt"
                                    onClick={() => {
                                      playSound("tick");
                                      openPanel(item, true);
                                    }}
                                    className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-black/55 text-neutral-200 backdrop-blur-md transition hover:border-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg,#fff)]"
                                  >
                                    <Code2 size={14} />
                                  </button>

                                  <button
                                    type="button"
                                    aria-label={"Copy " + item.name + " TSX"}
                                    title={
                                      isCopied
                                        ? "Copied TSX!"
                                        : item.tier === "premium"
                                          ? "Unique component · 1-click copy TSX"
                                          : "1-click copy TSX"
                                    }
                                    onClick={() => quickCopyCard(item)}
                                    className={`flex h-8 items-center justify-center gap-1 rounded-full border px-2.5 font-mono text-[11px] backdrop-blur-md transition ${
                                      isCopied
                                        ? "border-[#34C759] bg-[#34C759]/90 text-white"
                                        : item.tier === "premium"
                                          ? "border-[var(--accent)]/50 bg-black/70 text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--accent-fg,#fff)]"
                                          : "border-white/15 bg-black/55 text-neutral-200 hover:bg-black/80 hover:text-white"
                                    }`}
                                  >
                                    {isCopied ? (
                                      <>
                                        <Check size={12} />
                                        <span>Copied</span>
                                      </>
                                    ) : item.tier === "premium" ? (
                                      <>
                                        <Sparkles size={11} />
                                        <span>Unique</span>
                                      </>
                                    ) : (
                                      <Copy size={12} />
                                    )}
                                  </button>
                                </div>

                                <button
                                  type="button"
                                  aria-label={"Save " + item.name}
                                  aria-pressed={starred}
                                  onClick={() => bookmark(item.slug)}
                                  title={
                                    starred
                                      ? "Remove from saved"
                                      : "Save component"
                                  }
                                  className={`pointer-events-auto flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md transition ${
                                    starred
                                      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg,#fff)]"
                                      : "border-white/15 bg-black/55 text-neutral-200 hover:bg-black/80 hover:text-white"
                                  }`}
                                >
                                  <Bookmark
                                    size={14}
                                    fill={starred ? "currentColor" : "none"}
                                  />
                                </button>
                              </div>
                            </div>

                            <div
                              className={`relative z-10 flex items-center justify-between gap-2 px-1.5 pt-3 pb-1 ${
                                list ? "flex-1 flex-col items-start sm:py-2" : ""
                              }`}
                            >
                              <div className="min-w-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    playSound("pop");
                                    openPanel(item);
                                  }}
                                  className="inline-flex max-w-full items-center gap-1.5 text-left text-[14.5px] font-semibold tracking-tight text-[var(--fg)] transition-colors hover:text-[var(--accent)]"
                                >
                                  <span className="truncate">{item.name}</span>
                                  <ArrowUpRight
                                    size={15}
                                    className="shrink-0 text-[var(--accent)] opacity-85 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                                  />
                                </button>
                                {list && (
                                  <p className="mt-1.5 text-[13.5px] leading-relaxed text-[var(--muted)]">
                                    {item.description}
                                  </p>
                                )}
                              </div>

                              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--muted)]">
                                <Mark size={11} />
                                {item.gesture}
                              </span>
                            </div>
                          </SpotlightCard>
                        </motion.div>
                      );
                    })}
                </AnimatePresence>
              </div>

              {/* Pagination */}
              {lastPage > 0 && (
                <nav
                  aria-label="Gallery pages"
                  className="mt-10 flex items-center justify-center gap-2"
                >
                  <button
                    type="button"
                    disabled={current === 0}
                    aria-label="Previous page"
                    onClick={() => go(current - 1)}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] transition hover:border-[var(--border-hi)] disabled:opacity-35"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <select
                    aria-label="Page"
                    value={current}
                    onChange={(e) => go(Number(e.target.value))}
                    className="h-10 rounded-full border border-[var(--border)] bg-[var(--surface)] px-4 font-mono text-[12.5px] text-[var(--fg)] focus:outline-none"
                  >
                    {Array.from({ length: lastPage + 1 }, (_, i) => (
                      <option value={i} key={i}>
                        Page {i + 1} / {lastPage + 1}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={current === lastPage}
                    aria-label="Next page"
                    onClick={() => go(current + 1)}
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] transition hover:border-[var(--border-hi)] disabled:opacity-35"
                  >
                    <ChevronRight size={16} />
                  </button>
                </nav>
              )}

              {/* Empty State */}
              {visible.length === 0 && (
                <div className="flex min-h-[300px] flex-col items-center justify-center rounded-[26px] border border-[var(--border)] bg-[var(--surface)] p-8 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
                    {onlySaved && !saved.length ? (
                      <Bookmark size={20} />
                    ) : (
                      <Search size={20} />
                    )}
                  </div>
                  <h3 className="mt-4 text-xl font-semibold tracking-tight text-[var(--fg)]">
                    {onlySaved && !saved.length
                      ? "No saved components yet"
                      : "No matching components"}
                  </h3>
                  <p className="mt-1.5 text-[13.5px] text-[var(--muted)]">
                    {onlySaved && !saved.length
                      ? "Click the bookmark icon on any card to save it locally."
                      : "Try a different keyword or reset the active filters."}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      playSound("tick");
                      clear();
                    }}
                    className="mt-5 rounded-full bg-[var(--accent)] px-5 py-2 text-[13px] font-semibold text-[var(--accent-fg,#fff)]"
                  >
                    Show all components
                  </button>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      {/* RareUI Editorial Footer with Bencho Halftone Dot-Matrix Accent */}
      <footer className="relative mx-auto mt-24 w-full max-w-[1260px] px-4 pb-8 sm:px-6">
        <SpotlightCard className="rounded-[30px] px-6 pt-10 pb-8 sm:px-10">
          <div
            aria-hidden="true"
            className="dot-grid-bg pointer-events-none absolute inset-x-0 bottom-0 h-48 opacity-45 [mask-image:linear-gradient(to_top,black,transparent)]"
          />

          {/* Top Row */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border)] pb-8">
            <a
              href="#top"
              className="inline-flex items-center gap-2.5 text-[16px] font-semibold tracking-tight text-[var(--fg)]"
            >
              <RareFlower className="h-5 w-5 text-[var(--accent)]" />
              <span>Nudge</span>
            </a>

            <div className="flex flex-wrap items-center gap-5 text-[13px] text-[var(--muted)]">
              <a
                href="#top"
                className="transition-colors hover:text-[var(--fg)]"
              >
                Home
              </a>
              <a
                href="#bento"
                className="transition-colors hover:text-[var(--fg)]"
              >
                Showcase
              </a>
              <a
                href="#physics-lab"
                className="transition-colors hover:text-[var(--fg)]"
              >
                Spring Lab
              </a>
              <button
                type="button"
                onClick={() => browse("")}
                className="transition-colors hover:text-[var(--fg)]"
              >
                Components
              </button>
              <button
                type="button"
                onClick={() => browse("", true)}
                className="transition-colors hover:text-[var(--fg)]"
              >
                Saved
              </button>
              <button
                type="button"
                onClick={() => openPanel("about")}
                className="transition-colors hover:text-[var(--fg)]"
              >
                About
              </button>
            </div>
          </div>

          {/* RareUI Massive Editorial Display Wordmark */}
          <div className="relative z-10 py-10 text-center sm:py-14">
            <div className="select-none text-[clamp(38px,8.5vw,118px)] font-semibold leading-[0.95] tracking-[-0.055em] text-[var(--fg)]">
              Tasteful Components
            </div>
          </div>

          {/* Bottom Legal / Meta Bar */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-6 text-[12.5px] text-[var(--muted)]">
            <div className="flex flex-wrap items-center gap-3">
              <span>Nudge © 2026</span>
              <span className="text-[var(--muted-2)]">·</span>
              <span className="font-mono text-[11.5px]">
                {entries.length} Interactive Components
              </span>
              <span className="text-[var(--muted-2)]">·</span>
              <span>
                Craft inspired by{" "}
                <a
                  href="https://www.rareui.com"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[var(--fg-2)] underline decoration-[var(--border-hi)] underline-offset-4 hover:text-[var(--accent)]"
                >
                  Rare UI
                </a>{" "}
                &{" "}
                <a
                  href="https://www.bencho.dev"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[var(--fg-2)] underline decoration-[var(--border-hi)] underline-offset-4 hover:text-[var(--accent)]"
                >
                  Bencho
                </a>
              </span>
            </div>

            <a
              href="#top"
              className="inline-flex items-center gap-1.5 font-medium text-[var(--fg-2)] transition-colors hover:text-[var(--accent)]"
            >
              Back to top
              <ArrowUp size={14} />
            </a>
          </div>
        </SpotlightCard>
      </footer>

      {/* Floating macOS-style Spring Magnification Dock */}
      <MagneticDock
        savedCount={saved.length}
        muted={muted}
        reducedMotion={reducedMotion}
        onAll={() => browse("")}
        onSearch={() => openPanel("find")}
        onSaved={() => browse("", true)}
        onToggleSound={toggleSound}
        onToggleMotion={() => {
          setReducedMotion((v) => !v);
          playSound("tick");
        }}
        onTheme={theme}
      />

      {/* Responsive Component Studio / Command Palette / Live Tour Dialog */}
      <dialog
        ref={dialog}
        className="nudge-dialog"
        aria-labelledby="modal-title"
        onClose={() => setPanel(null)}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        <div className="relative">
          <button
            type="button"
            aria-label="Close"
            onClick={() => dialog.current?.close()}
            className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface-2)] text-[var(--muted)] transition-colors hover:border-[var(--border-hi)] hover:text-[var(--fg)]"
          >
            <X size={16} />
          </button>

          {panel === "find" ? (
            <CommandPalette
              onSelectEntry={(entry) => openPanel(entry)}
              actions={paletteActions}
            />
          ) : panel === "demo" ? (
            <LiveTour
              demos={actionDemos}
              onOpenStudio={(item) => openPanel(item, true)}
            />
          ) : panel === "about" ? (
            <About />
          ) : (
            panel && (
              <StudioModal
                key={panel.slug}
                entry={panel}
                initialCode={initialCode}
                onSelectEntry={(next) => openPanel(next, false)}
              />
            )
          )}
        </div>
      </dialog>
    </MotionConfig>
  );
}
