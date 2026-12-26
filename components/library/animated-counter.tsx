"use client";
import { useState, useEffect } from "react";
import { motion } from "motion/react";

export default function AnimatedCounter() {
  const [value, setValue] = useState(0);
  const [n, setN] = useState(1200);
  useEffect(() => {
    const timer = setInterval(
      () =>
        setValue((v) => {
          if (v >= n) {
            clearInterval(timer);
            return n;
          }
          return v + Math.ceil((n - v) / 6);
        }),
      25,
    );
    return () => clearInterval(timer);
  }, [n]);
  return (
    <button
      type="button"
      className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] text-center!"
      onClick={() => setN(n + 100)}
    >
      <motion.output
        key={n}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="block text-4xl font-semibold tabular-nums"
      >
        {value.toLocaleString("en-US")}
      </motion.output>
      + 100
    </button>
  );
}
