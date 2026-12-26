"use client";
import { motion } from "motion/react";

export default function SpringWrapper({
  children = (
    <button
      type="button"
      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
    >
      Bounce
    </button>
  ),
  stiffness = 360,
}: { children?: React.ReactNode; stiffness?: number } = {}) {
  return (
    <motion.div
      whileTap={{ scale: 0.82 }}
      whileHover={{ y: -8, scale: 1.06 }}
      transition={{ type: "spring", stiffness, damping: 11 }}
    >
      {children}
    </motion.div>
  );
}
