"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Check as ICheck, ArrowRight as IArrowRight } from "lucide-react";

export default function MorphingButton() {
  const [open, setOpen] = useState(false);

  return (
    <motion.button
      type="button"
      layout
      transition={{ type: "spring", bounce: 0.35 }}
      style={{ borderRadius: open ? 30 : 13 }}
      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
      onClick={() => setOpen(!open)}
      aria-label="Toggle confirmation"
    >
      {open ? (
        <ICheck size={20} />
      ) : (
        <>
          Continue <IArrowRight size={17} />
        </>
      )}
    </motion.button>
  );
}
