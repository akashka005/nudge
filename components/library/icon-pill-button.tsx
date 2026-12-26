"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Compass as ICompass } from "lucide-react";

export default function IconPillButton({
  label = "Explore",
  onPress,
}: { label?: string; onPress?: () => void } = {}) {
  const [n, setN] = useState(0);

  return (
    <button
      type="button"
      className="flex items-center gap-2 rounded-full border border-zinc-200 bg-white py-2 pr-5 pl-2 text-sm text-black shadow-xs"
      onClick={() => {
        setN(n + 1);
        onPress?.();
      }}
    >
      <motion.span
        className="inline-grid size-9 shrink-0 place-items-center rounded-full bg-zinc-100 text-zinc-900 hover:bg-zinc-200"
        animate={{ rotate: n * 130 }}
      >
        <ICompass size={20} />
      </motion.span>
      {label}
    </button>
  );
}
