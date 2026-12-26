"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function StaggeredReveal({
  items = ["Ideate", "Prototype", "Launch"],
}: { items?: string[] } = {}) {
  const [n, setN] = useState(0);

  return (
    <button
      type="button"
      className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2"
      onClick={() => setN(n + 1)}
    >
      <span className="text-xs font-normal text-zinc-500">
        Replay sequence ↻
      </span>
      {items.map((x, i) => (
        <motion.span
          key={x + n}
          className="rounded-lg bg-zinc-100 p-2"
          initial={{ y: 15, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: i * 0.14 }}
        >
          {x}
        </motion.span>
      ))}
    </button>
  );
}
