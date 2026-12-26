"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function SplitText({
  text = "Playful.",
}: { text?: string } = {}) {
  const [n, setN] = useState(0);

  return (
    <button
      type="button"
      className="text-4xl font-semibold tracking-tighter text-black"
      onClick={() => setN(n + 1)}
      key={n}
    >
      {[...text].map((t, i) => (
        <motion.span
          className="inline-block"
          key={i}
          animate={{ y: [0, -16, 0], rotate: [0, 8, 0] }}
          transition={{
            delay: i * 0.07,
            duration: 0.5,
            repeat: Infinity,
            repeatDelay: 2,
          }}
        >
          {t}
        </motion.span>
      ))}
    </button>
  );
}
