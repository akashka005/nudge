"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { ArrowRight as IArrowRight } from "lucide-react";

export default function SoftButton({
  label = "Continue",
  onPress,
}: { label?: string; onPress?: () => void } = {}) {
  const [open, setOpen] = useState(false);

  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.95 }}
      onClick={() => {
        setOpen(!open);
        onPress?.();
      }}
      className="flex items-center gap-2 rounded-2xl bg-orange-100 px-5 py-3 text-sm font-semibold text-orange-900"
    >
      {label}
      <motion.span animate={{ x: open ? 4 : 0 }}>
        <IArrowRight size={16} />
      </motion.span>
    </motion.button>
  );
}
