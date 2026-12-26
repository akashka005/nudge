"use client";
import { useState, useEffect } from "react";
import { useReducedMotion } from "motion/react";
import { Sparkles as ISparkles } from "lucide-react";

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

export default function StreamingLoader({
  text = "I found three patterns in the report. The strongest signal is repeat usage.",
}: { text?: string } = {}) {
  const p = useTicker(50, text.length + 36);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <ISparkles className="mb-2 text-orange-500" size={18} />
      {text.slice(0, p)}
      <span className="animate-pulse"> ▍</span>
    </div>
  );
}
