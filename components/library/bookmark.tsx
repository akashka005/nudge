"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Bookmark as Icon } from "lucide-react";

export default function Bookmark({
  onChange,
}: {
  onChange?: (saved: boolean) => void;
}) {
  const [saved, setSaved] = useState(false);
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.94 }}
      aria-pressed={saved}
      onClick={() => {
        setSaved(!saved);
        onChange?.(!saved);
      }}
      className="flex h-[50px] w-[132px] cursor-pointer items-center justify-center gap-2 rounded-2xl bg-neutral-950 text-[15px] font-medium text-white shadow-lg"
    >
      <motion.span
        key={String(saved)}
        initial={{ scale: 0.7, rotate: -12 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: "spring", stiffness: 550, damping: 14 }}
      >
        <Icon size={18} fill={saved ? "white" : "none"} />
      </motion.span>
      {saved ? "Saved" : "Save"}
    </motion.button>
  );
}
