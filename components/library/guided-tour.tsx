"use client";
import { useState } from "react";

export default function GuidedTour() {
  const [n, setN] = useState(0);
  const steps = ["Projects", "Invite", "Settings"];
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <div className="flex items-center justify-between gap-2">
        {steps.map((x, i) => (
          <span
            key={x}
            className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
            style={{ outline: i === n ? "2px solid orange" : "none" }}
          >
            {x}
          </span>
        ))}
      </div>
      <p className="my-5">
        {
          [
            "Browse your work",
            "Share a project",
            "Adjust your settings",
            "All set!",
          ][n]
        }
      </p>
      <button
        type="button"
        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
        onClick={() => setN((n + 1) % 4)}
      >
        {n === 3 ? "Restart tour" : "Next →"}
      </button>
    </div>
  );
}
