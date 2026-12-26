"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function RatingControl() {
  const [n, setN] = useState(3);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] text-center">
      <div className="flex items-center justify-between gap-2 mb-3">
        {["😣", "😕", "😐", "🙂", "😍"].map((x, i) => (
          <motion.button
            type="button"
            key={x}
            onClick={() => setN(i)}
            animate={{ scale: n === i ? 1.4 : 0.9, opacity: n === i ? 1 : 0.6 }}
            className="text-2xl"
          >
            {x}
          </motion.button>
        ))}
      </div>
      {["Awful", "Poor", "Fair", "Good", "Excellent"][n]}
    </div>
  );
}
