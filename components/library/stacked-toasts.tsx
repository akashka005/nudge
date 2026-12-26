"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function StackedToasts() {
  const [open, setOpen] = useState(false);

  return (
    <button
      type="button"
      className="relative w-[90%] max-w-[270px] text-sm text-zinc-900 h-44"
      aria-expanded={open}
      onClick={() => setOpen(!open)}
    >
      {["Upload complete", "Invitation sent", "Changes saved"].map((x, i) => (
        <motion.span
          key={i}
          className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] absolute! top-0 left-0 w-full!"
          style={{ zIndex: 3 - i }}
          animate={{
            y: open ? i * 60 : 45 + i * 11,
            scale: open ? 1 : 1 - i * 0.08,
          }}
        >
          ✓ {x}
        </motion.span>
      ))}
    </button>
  );
}
