"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function LiquidToggle() {
  const [open, setOpen] = useState(false);

  return (
    <button
      type="button"
      role="switch"
      aria-label="Liquid switch"
      aria-checked={open}
      onClick={() => setOpen(!open)}
      className="relative h-13 w-24 rounded-full bg-zinc-300 p-1.5 shadow-inner transition-colors aria-checked:bg-orange-500"
    >
      <motion.span
        className="block size-10 rounded-full bg-white shadow-md"
        animate={{ x: open ? 44 : 0, scaleX: [1, 1.75, 1] }}
        transition={{ duration: 0.38 }}
      />
    </button>
  );
}
