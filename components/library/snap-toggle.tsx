"use client";

import { useState } from "react";
import { motion } from "motion/react";

export default function SnapToggle({
  onChange,
}: {
  onChange?: (value: boolean) => void;
}) {
  const [on, setOn] = useState(true);
  return (
    <motion.button
      type="button"
      role="switch"
      aria-label="Snap toggle"
      aria-checked={on}
      onClick={() => {
        setOn(!on);
        onChange?.(!on);
      }}
      initial={false}
      animate={{ backgroundColor: on ? "#fc591a" : "#9b9b99" }}
      className="h-[68px] w-[120px] cursor-pointer rounded-full p-1.5 shadow-[inset_0_4px_8px_#0005,0_2px_0_#fffa]"
    >
      <motion.span
        initial={false}
        animate={{ x: on ? 52 : 0 }}
        whileTap={{ scale: 0.92 }}
        transition={{ type: "spring", stiffness: 510, damping: 19 }}
        className="block size-14 rounded-full bg-[radial-gradient(circle_at_40%_30%,white,#ede8e1_80%)] shadow-[inset_0_2px_2px_white,0_4px_7px_#39281788]"
      />
    </motion.button>
  );
}
