"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CornerDownLeft,
  Keyboard,
  Mouse,
  MousePointer2,
  MousePointerClick,
  MoveHorizontal,
  Play,
  Search,
  Zap,
} from "lucide-react";
import { entries, type Entry } from "../catalog";
import { RareFlower } from "../ui/rare-flower";
import { playSound } from "../ui/ui-sound";

export type QuickAction = {
  id: string;
  label: string;
  hint: string;
  onRun: () => void;
};

type PaletteItem =
  | { kind: "action"; action: QuickAction }
  | { kind: "entry"; entry: Entry };

const GESTURE_ICONS: Record<Entry["gesture"], typeof MousePointerClick> = {
  Hover: MousePointer2,
  Press: MousePointerClick,
  Drag: MoveHorizontal,
  Type: Keyboard,
  Scroll: Mouse,
  Auto: Play,
};

function matchesTerms(haystack: string, terms: string[]): boolean {
  if (terms.length === 0) return true;
  const lower = haystack.toLowerCase();
  return terms.every((term) => lower.includes(term));
}

export function CommandPalette({
  onSelectEntry,
  actions,
}: {
  onSelectEntry: (entry: Entry) => void;
  actions: QuickAction[];
}) {
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const terms = useMemo(
    () =>
      query
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .filter(Boolean),
    [query],
  );

  const matchedActions = useMemo(
    () =>
      actions.filter((action) =>
        matchesTerms(`${action.label} ${action.hint} ${action.id}`, terms),
      ),
    [actions, terms],
  );

  const matchedEntries = useMemo(
    () =>
      entries
        .filter((entry) =>
          matchesTerms(
            [
              entry.name,
              entry.group || "Originals",
              entry.slug,
              entry.category,
              entry.gesture,
              entry.description,
              entry.number ?? "",
            ].join(" "),
            terms,
          ),
        )
        .slice(0, 8),
    [terms],
  );

  const combined = useMemo<PaletteItem[]>(() => {
    const list: PaletteItem[] = [];
    for (const action of matchedActions) {
      list.push({ kind: "action", action });
    }
    for (const entry of matchedEntries) {
      list.push({ kind: "entry", entry });
    }
    return list;
  }, [matchedActions, matchedEntries]);

  const activeIndex =
    combined.length > 0 ? Math.min(active, combined.length - 1) : 0;

  useEffect(() => {
    itemRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);

  function executeItem(item: PaletteItem) {
    playSound("pop");
    if (item.kind === "action") {
      item.action.onRun();
    } else {
      onSelectEntry(item.entry);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (combined.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((activeIndex + 1) % combined.length);
      playSound("tick");
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((activeIndex - 1 + combined.length) % combined.length);
      playSound("tick");
      return;
    }

    if (e.key === "Enter") {
      e.preventDefault();
      const target = combined[activeIndex];
      if (target) executeItem(target);
    }
  }

  return (
    <div className="p-5 sm:p-6">
      <h2 id="modal-title" className="sr-only">
        Command palette
      </h2>

      {/* Search Header */}
      <div className="flex items-center gap-2.5 border-b border-[var(--border)] pb-3.5 pr-11">
        <Search size={17} className="shrink-0 text-[var(--accent)]" />
        <input
          autoFocus
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls="command-palette-list"
          aria-label="Search components and quick actions"
          placeholder={`Search ${entries.length} components or run a command…`}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={handleKeyDown}
          className="w-full bg-transparent text-[15px] text-[var(--fg)] placeholder:text-[var(--muted)] focus:outline-none"
        />
        <kbd className="shrink-0 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--muted)]">
          ESC
        </kbd>
      </div>

      {/* Results List */}
      <div
        id="command-palette-list"
        role="listbox"
        aria-label="Command palette results"
        className="mt-3 max-h-[54vh] space-y-4 overflow-y-auto pr-0.5"
      >
        {/* QUICK ACTIONS */}
        {matchedActions.length > 0 && (
          <div>
            <div className="mb-1.5 flex items-center justify-between px-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--muted-2)]">
              <span>Quick Actions</span>
              <span>{matchedActions.length}</span>
            </div>

            <div className="space-y-1">
              {matchedActions.map((action, idx) => {
                const isSelected = activeIndex === idx;
                return (
                  <button
                    key={action.id}
                    ref={(el) => {
                      itemRefs.current[idx] = el;
                    }}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActive(idx)}
                    onClick={() => executeItem({ kind: "action", action })}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors ${
                      isSelected
                        ? "bg-[var(--accent-soft)] text-[var(--fg)] ring-1 ring-[var(--accent)]/45"
                        : "text-[var(--fg-2)] hover:bg-[var(--surface-2)]"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border ${
                          isSelected
                            ? "border-[var(--accent)]/50 bg-[var(--accent)] text-white"
                            : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--accent)]"
                        }`}
                      >
                        <Zap size={12} />
                      </span>
                      <span className="truncate text-[13.5px] font-medium">
                        {action.label}
                      </span>
                    </div>

                    <span className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 font-mono text-[10.5px] text-[var(--muted)]">
                      {action.hint}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* COMPONENTS */}
        {matchedEntries.length > 0 && (
          <div>
            <div className="mb-1.5 flex items-center justify-between px-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--muted-2)]">
              <span>Components</span>
              <span>
                {matchedEntries.length} / {entries.length}
              </span>
            </div>

            <div className="space-y-1">
              {matchedEntries.map((entry, idx) => {
                const flatIndex = matchedActions.length + idx;
                const isSelected = activeIndex === flatIndex;
                const GestureIcon = GESTURE_ICONS[entry.gesture];

                return (
                  <button
                    key={entry.slug}
                    ref={(el) => {
                      itemRefs.current[flatIndex] = el;
                    }}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setActive(flatIndex)}
                    onClick={() => executeItem({ kind: "entry", entry })}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left transition-colors ${
                      isSelected
                        ? "bg-[var(--accent-soft)] text-[var(--fg)] ring-1 ring-[var(--accent)]/45"
                        : "text-[var(--fg-2)] hover:bg-[var(--surface-2)]"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[14px] font-medium">
                          {entry.name}
                        </span>
                        {entry.number !== undefined && entry.number <= 250 && (
                          <span className="shrink-0 font-mono text-[10.5px] text-[var(--accent)]">
                            [{entry.number}]
                          </span>
                        )}
                      </div>
                      <div className="truncate text-[12px] text-[var(--muted)]">
                        {entry.description}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2 py-0.5 font-mono text-[10.5px] text-[var(--fg-2)]">
                        <GestureIcon
                          size={10}
                          className="text-[var(--accent)]"
                        />
                        {entry.gesture}
                      </span>
                      <span className="max-w-[110px] truncate rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 font-mono text-[10.5px] text-[var(--muted)] sm:max-w-none">
                        {entry.group || "Originals"}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Empty State */}
        {combined.length === 0 && (
          <div className="py-10 text-center">
            <p className="text-[14px] font-medium text-[var(--fg)]">
              No matching commands or components
            </p>
            <p className="mt-1 text-[12.5px] text-[var(--muted)]">
              Try searching by component name, gesture (Hover, Drag), or group.
            </p>
          </div>
        )}
      </div>

      {/* Footer Keyboard Legend */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3 font-mono text-[11px] text-[var(--muted)]">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <kbd className="rounded border border-[var(--border)] bg-[var(--surface-2)] px-1 py-0.5 text-[10px]">
              ↑
            </kbd>
            <kbd className="rounded border border-[var(--border)] bg-[var(--surface-2)] px-1 py-0.5 text-[10px]">
              ↓
            </kbd>
            <span>Navigate</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <kbd className="inline-flex items-center rounded border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-0.5 text-[10px]">
              <CornerDownLeft size={10} />
            </kbd>
            <span>Select</span>
          </span>
        </div>

        <div className="inline-flex items-center gap-1.5 text-[var(--muted-2)]">
          <RareFlower className="h-3 w-3 text-[var(--accent)]" />
          <span>{entries.length} indexed</span>
        </div>
      </div>
    </div>
  );
}
