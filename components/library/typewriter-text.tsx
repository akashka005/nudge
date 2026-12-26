"use client";
import { useState, useEffect } from "react";
import { useReducedMotion } from "motion/react";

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

export default function TypewriterText({
  text = "Hello, Nudge.",
  speed = 100,
}: { text?: string; speed?: number } = {}) {
  const i = useTicker(speed, text.length + 12);
  return (
    <span className="font-mono text-xl text-black">
      {text.slice(0, i)}
      <span className="animate-pulse text-orange-600">▍</span>
    </span>
  );
}
