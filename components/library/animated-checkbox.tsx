"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Check as ICheck } from "lucide-react";

export default function AnimatedCheckbox() {
  const [open, setOpen] = useState(false);

  return (
    <label className="flex items-center gap-2 cursor-pointer text-sm text-black">
      <input
        className="peer sr-only"
        type="checkbox"
        checked={open}
        onChange={(e) => setOpen(e.target.checked)}
      />
      <motion.span
        className="grid place-items-center size-7 rounded-lg border border-zinc-300 text-white peer-focus-visible:ring-2"
        animate={{
          backgroundColor: open ? "#fa561c" : "#fff",
          scale: open ? [1, 0.8, 1.15, 1] : 1,
        }}
      >
        {open && <ICheck size={18} />}
      </motion.span>
      Enable updates
    </label>
  );
}
