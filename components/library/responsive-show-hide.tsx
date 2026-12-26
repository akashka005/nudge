"use client";
import { useState } from "react";

export default function ResponsiveShowHide({
  children,
  fallback,
}: { children?: React.ReactNode; fallback?: React.ReactNode } = {}) {
  const [n, setN] = useState(250);
  return (
    <div className="w-full">
      <div
        className="@container mx-auto max-w-full"
        style={{ width: children ? "100%" : n }}
      >
        <div className="hidden @min-[220px]:block">
          {children ?? (
            <span className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200 block text-center">
              Wide · {n}px
            </span>
          )}
        </div>
        <div className="@min-[220px]:hidden">
          {fallback ?? (
            <span className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200 block text-center">
              Compact
            </span>
          )}
        </div>
      </div>
      {!children && (
        <input
          type="range"
          className="mx-auto mt-4 block"
          aria-label="Preview width"
          min="130"
          max="260"
          value={n}
          onChange={(e) => setN(+e.target.value)}
        />
      )}
    </div>
  );
}
