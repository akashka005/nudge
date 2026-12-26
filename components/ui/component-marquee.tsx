"use client";

import { useMemo } from "react";
import { playSound } from "./ui-sound";

export interface MarqueeGroup {
  name: string;
  count: number;
}

export interface ComponentMarqueeProps {
  groups: MarqueeGroup[];
  onSelect: (groupName: string) => void;
  activeGroup?: string;
  className?: string;
}

function buildRow(items: MarqueeGroup[], minLength = 8): MarqueeGroup[] {
  if (items.length === 0) return [];
  const out: MarqueeGroup[] = [];
  while (out.length < minLength) {
    out.push(...items);
  }
  return out;
}

interface MarqueeRowProps {
  items: MarqueeGroup[];
  reverse?: boolean;
  activeGroup?: string;
  onSelect: (groupName: string) => void;
}

function MarqueeRow({
  items,
  reverse = false,
  activeGroup,
  onSelect,
}: MarqueeRowProps) {
  const trackClass = reverse ? "marquee-track-rev" : "marquee-track";

  const renderSegment = (duplicate: boolean) => (
    <div
      aria-hidden={duplicate || undefined}
      className="flex shrink-0 items-center gap-2.5 pr-2.5"
    >
      {items.map((group, idx) => {
        const isActive = activeGroup === group.name;
        return (
          <button
            key={`${group.name}-${idx}-${duplicate ? "dup" : "orig"}`}
            type="button"
            tabIndex={duplicate ? -1 : 0}
            onClick={() => {
              playSound("tick");
              onSelect(group.name);
            }}
            className={`group/pill inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-[12.5px] font-medium whitespace-nowrap transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] ${
              isActive
                ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--fg)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--fg-2)] hover:border-[var(--accent)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full transition-colors duration-200 ${
                isActive
                  ? "bg-[var(--accent)]"
                  : "bg-[var(--muted-2)] group-hover/pill:bg-[var(--accent)]"
              }`}
            />
            <span className="transition-colors duration-200 group-hover/pill:text-[var(--fg)]">
              {group.name}
            </span>
            <span
              className={`rounded-full px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums transition-colors duration-200 ${
                isActive
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "bg-[var(--surface-2)] text-[var(--muted)] group-hover/pill:bg-[var(--accent-soft)] group-hover/pill:text-[var(--accent)]"
              }`}
            >
              {group.count}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="w-full overflow-hidden">
      <div
        className={`${trackClass} flex w-max will-change-transform hover:[animation-play-state:paused] focus-within:[animation-play-state:paused]`}
      >
        {renderSegment(false)}
        {renderSegment(true)}
      </div>
    </div>
  );
}

export function ComponentMarquee({
  groups,
  onSelect,
  activeGroup,
  className = "",
}: ComponentMarqueeProps) {
  const { row1, row2 } = useMemo(() => {
    if (groups.length === 0) {
      return { row1: [] as MarqueeGroup[], row2: [] as MarqueeGroup[] };
    }

    if (groups.length === 1) {
      const filled = buildRow(groups);
      return { row1: filled, row2: filled };
    }

    const firstHalf = groups.filter((_, i) => i % 2 === 0);
    const secondHalf = groups.filter((_, i) => i % 2 === 1);

    return {
      row1: buildRow(firstHalf),
      row2: buildRow(secondHalf.length > 0 ? secondHalf : [...groups].reverse()),
    };
  }, [groups]);

  if (groups.length === 0) return null;

  return (
    <div
      aria-label="Browse component collections"
      className={`relative flex w-full flex-col gap-2.5 py-1 [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)] [-webkit-mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)] ${className}`}
    >
      <MarqueeRow
        items={row1}
        activeGroup={activeGroup}
        onSelect={onSelect}
      />
      <MarqueeRow
        items={row2}
        reverse
        activeGroup={activeGroup}
        onSelect={onSelect}
      />
    </div>
  );
}
