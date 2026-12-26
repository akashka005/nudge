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

export default function LiquidLoader() {
  const p = useTicker(85, 101);
  return (
    <div className="grid place-items-center relative size-32 overflow-hidden rounded-full border-2 border-orange-400 bg-white">
      <motion.div
        className="absolute size-64 rounded-[38%] bg-orange-400"
        style={{ top: 90 - p + "%" }}
        animate={{ rotate: 360 }}
        transition={{ duration: 4, ease: "linear", repeat: Infinity }}
      />
      <b className="relative text-black">{p}%</b>
    </div>
  );
}
