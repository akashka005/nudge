"use client";
import { useState } from "react";

export default function GanttChart() {
  const [starts, setStarts] = useState([0, 3, 6]);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        Schedule <span>Day 1 – 10</span>
      </div>
      {["Plan", "Build", "Test"].map((x, i) => (
        <div key={x} className="relative h-8 rounded bg-zinc-100">
          <span
            className="absolute rounded-lg bg-indigo-200 px-1 py-2 text-xs"
            style={{ left: starts[i] * 10 + "%", width: "30%" }}
          >
            {x}
          </span>
          <input
            aria-label={x + " start day"}
            type="range"
            max="7"
            value={starts[i]}
            className="absolute inset-0 size-full cursor-grab opacity-0"
            onChange={(e) =>
              setStarts(starts.map((v, j) => (i === j ? +e.target.value : v)))
            }
          />
        </div>
      ))}
    </div>
  );
}
