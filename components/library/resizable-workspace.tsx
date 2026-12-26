"use client";
import { useState } from "react";

export default function ResizableWorkspace() {
  const [score, setScore] = useState(62);

  return (
    <div className="relative w-[90%] max-w-[270px] text-sm text-zinc-900 flex h-40 overflow-hidden rounded-xl bg-white">
      <div
        className="grid place-items-center bg-indigo-200"
        style={{ width: score + "%" }}
      >
        Files
      </div>
      <div className="relative w-1 bg-zinc-400">
        <input
          type="range"
          min="20"
          max="80"
          className="absolute top-1/2 left-0 w-36 -translate-x-1/2 rotate-90 opacity-0"
          aria-label="Pane size"
          value={score}
          onChange={(e) => setScore(+e.target.value)}
        />
        <div
          className="absolute inset-0 -inset-x-2! cursor-col-resize touch-none"
          onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={(e) => {
            if (e.buttons) {
              const r =
                e.currentTarget.parentElement!.parentElement!.getBoundingClientRect();
              setScore(
                Math.max(
                  20,
                  Math.min(80, ((e.clientX - r.left) * 100) / r.width),
                ),
              );
            }
          }}
        />
      </div>
      <span className="grid place-items-center grow">Editor</span>
    </div>
  );
}
