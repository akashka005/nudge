"use client";
import { motion } from "motion/react";

export default function FloatingElementsHero() {
  return (
    <div className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm grid place-items-center text-3xl font-bold tracking-tighter">
      Bring ideas to life.
      {["✷", "☀", "♡", "↗"].map((x, i) => (
        <motion.span
          key={x}
          className="inline-grid size-9 shrink-0 place-items-center rounded-full bg-zinc-100 text-zinc-900 hover:bg-zinc-200 absolute shadow-lg"
          style={{
            left: [14, 67, 21, 73][i] + "%",
            top: i < 2 ? 17 : 148,
            background: ["#f8ad84", "#fbc849", "#b3d9fa", "#a1dfc3"][i],
          }}
          animate={{ y: [-8, 8, -8], rotate: [-15, 12, -15] }}
          transition={{ duration: 2 + i * 0.5, repeat: Infinity }}
        >
          {x}
        </motion.span>
      ))}
    </div>
  );
}
