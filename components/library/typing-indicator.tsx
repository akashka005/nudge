"use client";
import { motion } from "motion/react";

export default function TypingIndicator() {
  return (
    <div
      role="status"
      aria-label="Typing"
      className="flex items-center gap-2 rounded-full bg-white px-5 py-4 shadow-sm"
    >
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="size-2.5 rounded-full bg-zinc-500"
          animate={{ y: [0, -6, 0], opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.15 }}
        />
      ))}
    </div>
  );
}
