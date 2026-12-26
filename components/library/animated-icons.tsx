"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function AnimatedIcons() {
  const [open, setOpen] = useState(false);

  return (
    <button
      type="button"
      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
      aria-label="Toggle menu"
      aria-expanded={open}
      onClick={() => setOpen(!open)}
    >
      <svg
        width="28"
        height="28"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <motion.path
          initial={false}
          animate={{ d: open ? "M5 5 L23 23" : "M3 9 L25 9" }}
        />
        <motion.path
          initial={false}
          animate={{ d: open ? "M5 23 L23 5" : "M3 19 L25 19" }}
        />
      </svg>
    </button>
  );
}
