"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function FlipCard() {
  const [open, setOpen] = useState(false);

  return (
    <motion.button
      type="button"
      className="relative h-36 w-56 rounded-2xl text-sm shadow-lg"
      style={{ transformStyle: "preserve-3d", transformPerspective: 600 }}
      animate={{ rotateY: open ? 180 : 0 }}
      onClick={() => setOpen(!open)}
    >
      <span className="absolute inset-0 grid place-items-center rounded-2xl bg-orange-500 text-2xl text-white backface-hidden">
        Bonjour ↗
      </span>
      <span className="absolute inset-0 grid place-items-center rotate-y-180 rounded-2xl bg-white text-xl text-black backface-hidden">
        Hello!
      </span>
    </motion.button>
  );
}
