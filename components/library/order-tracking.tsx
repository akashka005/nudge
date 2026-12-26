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

export default function OrderTracking() {
  const step = useTicker(2300, 4);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <b>Order #8024</b>
      {["Confirmed", "Packed", "In transit", "Delivered"].map((x, i) => (
        <div
          key={x}
          className="flex items-center gap-2"
          style={{ opacity: i > step ? 0.4 : 1 }}
        >
          {i <= step ? "✓" : "○"} {x}
        </div>
      ))}
    </div>
  );
}
