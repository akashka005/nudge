"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function RippleGrid() {
  const [n, setN] = useState(0);
  const [active, setActive] = useState(0);

  return (
    <button
      type="button"
      aria-label="Start ripple"
      className="grid grid-cols-12 gap-1"
      onClick={() => setN(n + 1)}
    >
      {Array.from({ length: 96 }, (_, i) => (
        <motion.span
          key={n + "-" + i}
          className="size-3 rounded-[3px] bg-orange-500"
          onPointerEnter={() => setActive(i)}
          animate={{ scale: [1, 0.22, 1], opacity: [0.6, 1, 0.6] }}
          transition={{
            delay:
              Math.hypot(
                (i % 12) - (active % 12),
                Math.floor(i / 12) - Math.floor(active / 12),
              ) * 0.045,
          }}
        />
      ))}
    </button>
  );
}
