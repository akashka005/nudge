"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function InkReveal() {
  const [open, setOpen] = useState(false);

  return (
    <button
      type="button"
      className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm bg-white font-serif text-3xl"
      onClick={() => setOpen(!open)}
    >
      Tap the page
      <motion.span
        className="absolute inset-0 grid place-items-center bg-zinc-900 text-white"
        animate={{ clipPath: "circle(" + (open ? 85 : 5) + "% at 27% 25%)" }}
        transition={{ duration: 0.75 }}
      >
        Ink.
      </motion.span>
    </button>
  );
}
