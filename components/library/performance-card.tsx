"use client";
import { useState } from "react";

export default function PerformanceCard() {
  const [open, setOpen] = useState(false);

  return (
    <button
      type="button"
      className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]"
      onClick={() => setOpen(!open)}
    >
      Performance
      <div className="my-2 text-4xl font-semibold tracking-tighter">
        {open ? "85.6" : "98.4"}%
      </div>
      <span className="text-emerald-700">
        {open ? "Previous month" : "↑ 12.8 points this month"}
      </span>
    </button>
  );
}
