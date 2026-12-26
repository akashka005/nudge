"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function OrigamiCard() {
  const [open, setOpen] = useState(false);

  return (
    <button
      type="button"
      className="relative h-28 w-44 bg-white text-zinc-950 shadow-lg"
      style={{ perspective: 470 }}
      onClick={() => setOpen(!open)}
    >
      See you Sunday.
      <motion.span
        className="absolute inset-0 origin-top bg-[#ffcc96]"
        style={{ clipPath: "polygon(0 0,100% 0,50% 90%)" }}
        animate={{ rotateX: open ? 135 : 0 }}
      />
      <motion.span
        className="absolute inset-0 origin-bottom bg-[#ffa66e]"
        style={{ clipPath: "polygon(0 100%,50% 40%,100% 100%)" }}
        animate={{ rotateX: open ? -130 : 0 }}
      />
    </button>
  );
}
