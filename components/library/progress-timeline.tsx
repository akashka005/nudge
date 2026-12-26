"use client";
import { useState, useEffect } from "react";
import { useReducedMotion } from "motion/react";
import { LoaderCircle as ILoaderCircle } from "lucide-react";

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

export default function ProgressTimeline() {
  const step = useTicker(1800, 5);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      {["Preparing", "Processing", "Rendering", "Published"].map((x, i) => (
        <div key={x} className="flex items-center gap-2">
          <span
            className="grid place-items-center size-6 rounded-full"
            style={{ background: i <= step ? "#b9f3d1" : "#eee" }}
          >
            {i < step ? "✓" : i + 1}
          </span>
          {x}
          {step === i && i < 3 && (
            <ILoaderCircle className="animate-spin" size={13} />
          )}
        </div>
      ))}
    </div>
  );
}
