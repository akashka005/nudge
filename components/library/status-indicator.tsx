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

export default function StatusIndicator() {
  const active = useTicker(4200, 2);
  return (
    <div
      role="status"
      className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs text-black shadow"
    >
      <span
        className="size-2 animate-pulse rounded-full"
        style={{ background: active ? "#ea8b18" : "#08aa67" }}
      />
      {active ? "Updating" : "All systems operational"}
    </div>
  );
}
