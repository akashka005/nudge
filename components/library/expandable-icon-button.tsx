"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Bookmark as IBookmark } from "lucide-react";

export default function ExpandableIconButton() {
  const [n, setN] = useState(0);
  const [open, setOpen] = useState(false);

  return (
    <motion.button
      type="button"
      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500 px-4!"
      onHoverStart={() => setOpen(true)}
      onHoverEnd={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      aria-label="Bookmark"
      aria-pressed={n === 1}
      onClick={() => setN(1 - n)}
    >
      <IBookmark size={18} fill={n ? "white" : "none"} />
      <motion.span
        className="overflow-hidden text-nowrap"
        animate={{ width: open ? "auto" : 0, marginLeft: open ? 0 : -8 }}
      >
        {n ? "Saved" : "Bookmark"}
      </motion.span>
    </motion.button>
  );
}
