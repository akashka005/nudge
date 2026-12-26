"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Sparkles as ISparkles } from "lucide-react";

export default function ShimmerButton() {
  const [open, setOpen] = useState(false);

  return (
    <motion.button
      type="button"
      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500 relative overflow-hidden"
      whileTap={{ scale: 0.95 }}
      onClick={() => setOpen(!open)}
    >
      <motion.span
        className="absolute -inset-y-2 w-12 -skew-x-12 bg-linear-to-r from-transparent via-white/40 to-transparent"
        animate={{ x: [-120, 120] }}
        transition={{ duration: 1.4, repeat: Infinity, repeatDelay: 1 }}
      />
      <ISparkles size={16} />
      {open ? "Enabled" : "Try Pro"}
    </motion.button>
  );
}
