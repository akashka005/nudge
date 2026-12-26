"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function Leaderboard() {
  const [open, setOpen] = useState(false);
  const scores: Record<string, number> = open
    ? { Mira: 362, Ari: 447, Lena: 316 }
    : { Mira: 96, Ari: 62, Lena: 85 };
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <button
        type="button"
        className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
        onClick={() => setOpen(!open)}
      >
        {open ? "All time" : "This week"} ⇄
      </button>
      {["Mira", "Ari", "Lena"]
        .sort((a, b) => scores[b] - scores[a])
        .map((x, i) => (
          <motion.div
            layout
            key={x}
            className="flex items-center justify-between gap-2"
          >
            {i + 1}. {x}
            <b>{scores[x]} pts</b>
          </motion.div>
        ))}
    </div>
  );
}
