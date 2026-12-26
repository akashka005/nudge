"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { ArrowUpRight as IArrowUpRight } from "lucide-react";

export default function MinimalButton({
  label = "Get started",
  onPress,
}: { label?: string; onPress?: () => void } = {}) {
  const [open, setOpen] = useState(false);

  return (
    <motion.button
      type="button"
      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
      whileTap={{ scale: 0.95 }}
      onClick={() => {
        setOpen(!open);
        onPress?.();
      }}
    >
      {open ? "Ready ✓" : label}
      <IArrowUpRight size={16} />
    </motion.button>
  );
}
