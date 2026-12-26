"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function ConfettiCelebration() {
  const [n, setN] = useState(0);

  return (
    <div className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm grid place-items-center">
      <button
        type="button"
        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
        onClick={() => setN(n + 1)}
      >
        Celebrate ✳
      </button>
      {n > 0 &&
        Array.from({ length: 40 }, (_, i) => (
          <motion.span
            key={n + "-" + i}
            className="pointer-events-none absolute size-2"
            style={{ background: ["#ff6122", "#45cca1", "#8d7ef5"][i % 3] }}
            initial={{ x: 0, y: 0 }}
            animate={{
              x: Math.sin(i) * 150,
              y: [0, -45 - i * 2, 160],
              rotate: 580 + i * 20,
              opacity: [1, 1, 0],
            }}
            transition={{ duration: 1 + (i % 4) * 0.18 }}
          />
        ))}
    </div>
  );
}
