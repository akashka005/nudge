"use client";
import { useState, useEffect } from "react";
import { motion, useReducedMotion } from "motion/react";

function useTicker(ms: number, total: number) {
  const [step, setStep] = useState(0);
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    const id = setInterval(() => setStep((v) => (v + 1) % total), ms);
    return () => clearInterval(id);
  }, [ms, total, reduce]);
  return step;
}

export default function RotatingWords({
  words = ["better.", "faster.", "together."],
}: { words?: string[] } = {}) {
  const i = useTicker(1700, words.length);
  return (
    <div className="text-3xl font-semibold tracking-tighter text-zinc-950">
      Build{" "}
      <motion.span
        key={i}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="inline-block font-serif text-orange-600 italic"
      >
        {words[i]}
      </motion.span>
    </div>
  );
}
