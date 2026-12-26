"use client";

import { useId, type ReactNode } from "react";
import { motion } from "motion/react";
import { playSound } from "./ui-sound";

export interface GooeyNavItem {
  value: string;
  label: string;
  icon?: ReactNode;
}

export function GooeyNav({
  items,
  value,
  onChange,
  layoutId = "gooey-pill",
}: {
  items: GooeyNavItem[];
  value: string;
  onChange: (value: string) => void;
  layoutId?: string;
}) {
  const filterId = useId().replace(/:/g, "");

  return (
    <div className="relative inline-flex items-center">
      {/* Subtle SVG gooey filter for liquid pill merge */}
      <svg className="hidden" aria-hidden="true">
        <defs>
          <filter id={filterId}>
            <feGaussianBlur in="SourceGraphic" stdDeviation="4" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      <div
        role="tablist"
        aria-label="Filter by collection"
        className="relative inline-flex flex-wrap items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--surface)] p-1"
      >
        {items.map((item) => {
          const active = item.value === value;
          return (
            <button
              key={item.value}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                if (item.value !== value) playSound("tick");
                onChange(item.value);
              }}
              className={`relative z-10 inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
                active
                  ? "text-[var(--accent-fg,#fff)]"
                  : "text-[var(--muted)] hover:text-[var(--fg)]"
              }`}
            >
              {active && (
                <motion.span
                  layoutId={layoutId}
                  transition={{
                    type: "spring",
                    stiffness: 430,
                    damping: 32,
                  }}
                  className="absolute inset-0 -z-10 rounded-full bg-[var(--accent)] shadow-[0_0_20px_var(--accent-glow)]"
                />
              )}
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
