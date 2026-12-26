"use client";
import { useState } from "react";

export default function Container({
  maxWidth,
  gutter = 16,
  children,
}: { maxWidth?: number; gutter?: number; children?: React.ReactNode } = {}) {
  const [n, setN] = useState(220);
  return (
    <div
      className="mx-auto w-full"
      style={{ maxWidth: maxWidth ?? n, paddingInline: gutter }}
    >
      {children ?? (
        <div className="flex flex-col gap-2 rounded-xl border border-dashed border-zinc-400 p-2 text-center text-xs text-zinc-700">
          Max width {n}px
          <input
            type="range"
            min="170"
            max="320"
            aria-label="Container width"
            value={n}
            onChange={(e) => setN(+e.target.value)}
          />
        </div>
      )}
    </div>
  );
}
