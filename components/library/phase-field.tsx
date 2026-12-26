"use client";

import { useState } from "react";
import { motion } from "motion/react";

export default function PhaseField() {
  const [phase, setPhase] = useState(0);
  return (
    <button
      type="button"
      aria-label="Shift wave pattern"
      onClick={() => setPhase((p) => p + 1)}
      className="relative block min-h-[210px] size-full cursor-pointer overflow-hidden rounded-[inherit] bg-[#080e15]"
    >
      <svg
        viewBox="0 0 400 240"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full"
        aria-hidden="true"
      >
        {Array.from({ length: 56 }, (_, i) => {
          const points = Array.from({ length: 101 }, (_, j) => {
            const p = j * 0.07;
            const y =
              80 +
              i * 1.5 +
              Math.sin(p * 1.6 + i * 0.075 + phase * 1.9) *
                55 *
                Math.cos(p * 0.6 + phase * 0.5) +
              Math.sin(p * 3 + phase) * 14;
            return (j ? "L" : "M") + j * 4 + " " + y.toFixed(2);
          }).join(" ");
          return (
            <motion.path
              key={i}
              initial={false}
              animate={{ d: points }}
              transition={{ duration: 0.7, ease: [0.25, 0.8, 0.35, 1] }}
              fill="none"
              stroke={"hsl(" + (139 + i * 1.9) + ",90%,70%)"}
              strokeOpacity=".78"
              strokeWidth=".85"
            />
          );
        })}
      </svg>
    </button>
  );
}
