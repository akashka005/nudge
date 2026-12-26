"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function BentoCard() {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <div className="flex items-center justify-between gap-2">
        <span>Performance</span>
        <button
          type="button"
          className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
          onClick={() => setOpen(!open)}
        >
          {open ? "Week" : "Month"} ⌄
        </button>
      </div>
      <div className="mt-2 text-3xl font-semibold tracking-tighter">
        {open ? "96.2" : "98.4"}%
      </div>
      <div className="mt-2 flex h-12 items-end gap-1">
        {Array.from({ length: 18 }, (_, i) => (
          <motion.div
            key={i}
            className="grow rounded-sm bg-orange-500"
            animate={{
              height: 10 + i * 1.3 + 10 * Math.sin(i + (open ? 3 : 1)),
            }}
          />
        ))}
      </div>
      <p className="mt-2 text-xs text-emerald-700">
        ↑ {open ? "4.5% this week" : "12.8% this month"}
      </p>
    </div>
  );
}
