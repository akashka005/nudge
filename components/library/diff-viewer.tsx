"use client";
import { useState } from "react";

export default function DiffViewer({
  before = ["button {", " gap: 4px", "}"],
  after = ["button {", " gap: 8px", "}"],
}: { before?: string[]; after?: string[] } = {}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <button
        type="button"
        className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200 mb-3"
        onClick={() => setOpen(!open)}
      >
        {open ? "Show all" : "Changes only"}
      </button>
      <div className="grid grid-cols-2 font-mono text-xs">
        {Array.from(
          { length: Math.max(before.length, after.length) },
          (_, i) => i,
        )
          .filter((i) => !open || before[i] !== after[i])
          .flatMap((i) =>
            [before[i], after[i]].map((x, j) => (
              <span
                key={i + "-" + j}
                style={{
                  background:
                    before[i] === after[i]
                      ? "white"
                      : j
                        ? "#cff8db"
                        : "#ffdbd2",
                }}
                className="p-1"
              >
                {x}
              </span>
            )),
          )}
      </div>
    </div>
  );
}
