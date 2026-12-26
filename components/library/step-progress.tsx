"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function StepProgress() {
  const [n, setN] = useState(0);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <div className="flex items-center justify-between gap-2">
        {["Details", "Review", "Done"].map((x, i) => (
          <button
            type="button"
            key={x}
            onClick={() => setN(i)}
            className="flex flex-col gap-2 items-center"
          >
            <span
              className="inline-grid size-9 shrink-0 place-items-center rounded-full bg-zinc-100 text-zinc-900 hover:bg-zinc-200"
              style={{
                background: n >= i ? "#161616" : "#eee",
                color: n >= i ? "white" : "#777",
              }}
            >
              {i < n ? "✓" : i + 1}
            </span>
            {x}
          </button>
        ))}
      </div>
      <motion.div
        className="mt-3 h-1 rounded-full bg-black"
        animate={{ width: ((n + 1) * 100) / 3 + "%" }}
      />
    </div>
  );
}
