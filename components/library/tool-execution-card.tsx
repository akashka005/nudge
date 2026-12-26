"use client";
import { useState } from "react";

export default function ToolExecutionCard({
  run = (a) => a.reduce((x, y) => x + y, 0),
}: { run?: (a: number[]) => number | Promise<number> } = {}) {
  const [s, setS] = useState("");

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <code>sum([12, 28])</code>
        <button
          type="button"
          className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
          onClick={async () => {
            setS("Running");
            try {
              setS("Result: " + (await run([12, 28])));
            } catch {
              setS("Failed");
            }
          }}
        >
          Run
        </button>
      </div>
      <output>{s || "Waiting"}</output>
    </div>
  );
}
