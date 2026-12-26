"use client";
import { useState } from "react";

export default function Stack({
  children,
  direction = "column",
  gap,
}: {
  children?: React.ReactNode;
  direction?: "row" | "column";
  gap?: number;
} = {}) {
  const [n, setN] = useState(8);
  return (
    <div
      className="flex max-w-full flex-wrap"
      style={{ gap: gap ?? n, flexDirection: direction }}
    >
      {children ?? (
        <>
          {["One", "Two", "Three"].map((x) => (
            <span
              className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
              key={x}
            >
              {x}
            </span>
          ))}
          <input
            type="range"
            aria-label="Stack gap"
            max="22"
            value={n}
            onChange={(e) => setN(+e.target.value)}
          />
        </>
      )}
    </div>
  );
}
