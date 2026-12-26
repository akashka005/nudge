"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Radio as IRadio } from "lucide-react";

export default function DynamicIsland() {
  const [open, setOpen] = useState(false);

  return (
    <motion.button
      type="button"
      layout
      style={{ borderRadius: 28 }}
      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
      onClick={() => setOpen(!open)}
    >
      <motion.span layout className="flex items-center gap-2">
        <IRadio className="animate-pulse text-lime-300" size={18} />
        {open ? "Recording in progress" : "Live"}
      </motion.span>
      {open && <span className="text-red-300">●</span>}
    </motion.button>
  );
}
