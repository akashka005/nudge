"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function ReactionPicker({
  onReact,
}: { onReact?: (emoji: string) => void } = {}) {
  const [n, setN] = useState(-1);
  return (
    <div className="flex items-center gap-2 rounded-full bg-white p-3 shadow-md">
      {Array.from("👍❤😂😮🎉").map((x, i) => (
        <motion.button
          type="button"
          key={i}
          whileHover={{ scale: 1.4, y: -8 }}
          animate={{ y: i === n ? -5 : 0 }}
          className="text-2xl aria-pressed:underline"
          aria-pressed={i === n}
          onClick={() => {
            setN(i);
            onReact?.(x);
          }}
        >
          {x}
        </motion.button>
      ))}
    </div>
  );
}
