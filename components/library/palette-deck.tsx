"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";

const palettes = [
  [
    "Afterglow",
    "radial-gradient(ellipse at 18% 112%,#22127c 10%,#4434ed 31%,transparent 58%),radial-gradient(ellipse at 98% 0%,#ff5013 2%,#ff743b 28%,transparent 64%),linear-gradient(45deg,#816eff,#ffc5ec 55%,#ffea98)",
  ],
  [
    "Lagoon",
    "radial-gradient(ellipse at 96% 84%,#dbffa1,transparent 61%),linear-gradient(55deg,#1616bd,#38caff,#bcffdd)",
  ],
  [
    "Apricot",
    "radial-gradient(ellipse at 25% 88%,#ffb000 10%,transparent 54%),linear-gradient(28deg,#ffce75,#fa2356,#bc78ff)",
  ],
];

export default function PaletteDeck() {
  const [front, setFront] = useState(0);
  const reduce = useReducedMotion();
  return (
    <button
      type="button"
      aria-label={palettes[front][0] + ", shuffle palette"}
      className="relative h-[164px] w-[146px] cursor-pointer text-[#161619]"
      onClick={() => setFront((f) => (f + 1) % 3)}
    >
      {palettes.map(([name, art], i) => {
        const pos = (i - front + 3) % 3;
        return (
          <motion.span
            key={name}
            initial={false}
            animate={{
              x: [0, -33, 33][pos],
              y: [7, -3, -2][pos],
              rotate: [-4, -17, 14][pos],
            }}
            whileHover={!pos && !reduce ? { y: -3, rotate: 1 } : undefined}
            transition={{ type: "spring", stiffness: 300, damping: 21 }}
            style={{ zIndex: [3, 2, 1][pos] }}
            className="absolute inset-0 flex flex-col rounded-[13px] bg-white p-[6px] shadow-[0_1px_3px_#0002,0_10px_16px_-7px_#19183c55]"
          >
            <span
              className="relative grow overflow-hidden rounded-lg"
              style={{ background: art }}
            >
              <span className="absolute inset-0 bg-[repeating-linear-gradient(90deg,#fff4_0,transparent_1px,#0003_3px,transparent_5px)] mix-blend-overlay" />
            </span>
            <span className="flex items-center justify-between px-1 pt-2 pb-0.5 text-[11px] leading-none font-semibold tracking-tight">
              {name}
              <span className="font-mono text-[10px] text-neutral-500">
                0{i + 1}
              </span>
            </span>
          </motion.span>
        );
      })}
    </button>
  );
}
