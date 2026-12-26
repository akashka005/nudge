"use client";
import { useState, useId } from "react";
import { motion } from "motion/react";

export default function FluidDock() {
  const [n, setN] = useState(0);
  const id = useId(),
    tabs = ["✦", "♧", "⌘", "♡"];
  return (
    <div className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm grid place-items-center">
      <svg width="0" height="0">
        <filter id={id}>
          <feGaussianBlur stdDeviation="6" />
          <feColorMatrix values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 0 0 0 23 -9" />
        </filter>
      </svg>
      <div
        className="flex items-center gap-2 relative"
        onPointerLeave={() => setN(-1)}
      >
        <div
          className="absolute inset-0 flex items-center gap-2"
          style={{ filter: "url(#" + id + ")" }}
        >
          {tabs.map((x, i) => (
            <motion.span
              key={x}
              animate={{ y: n === i ? -26 : 0, scale: n === i ? 1.23 : 1 }}
              className="size-12 rounded-full bg-orange-500"
            />
          ))}
        </div>
        {tabs.map((x, i) => (
          <button
            type="button"
            className="relative size-12 text-white"
            key={x}
            onPointerEnter={() => setN(i)}
            onClick={() => setN(i)}
          >
            <motion.span
              className="block text-xl"
              animate={{ y: n === i ? -26 : 0 }}
            >
              {x}
            </motion.span>
          </button>
        ))}
      </div>
    </div>
  );
}
