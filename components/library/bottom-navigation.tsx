"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function BottomNavigation() {
  const [n, setN] = useState(0);
  const tabs = ["Home", "Explore", "Saved", "You"];
  return (
    <nav className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex items-center justify-between gap-2">
      {["⌂", "✧", "♡", "◎"].map((v, i) => (
        <motion.button
          type="button"
          key={v}
          layout
          className="rounded-xl p-2 text-lg aria-pressed:bg-orange-100"
          aria-pressed={i === n}
          aria-label={tabs[i]}
          onClick={() => setN(i)}
        >
          {v} {n === i && <small>{tabs[i]}</small>}
        </motion.button>
      ))}
    </nav>
  );
}
