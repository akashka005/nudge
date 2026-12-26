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

export default function AgentActivityPanel({
  events = [
    "Reading brief",
    "Finding sources",
    "Drafting report",
    "Checking links",
  ],
}: { events?: string[] } = {}) {
  const step = useTicker(1400, events.length + 1);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] bg-zinc-950 p-4 text-left text-sm text-zinc-50 shadow-xl flex flex-col gap-2">
      <span className="text-[10px] font-semibold tracking-widest uppercase text-lime-300">
        Agent activity
      </span>
      {events.map((x, i) => (
        <div
          key={i}
          className="flex items-center gap-2 text-xs"
          style={{ opacity: i <= step ? 1 : 0.45 }}
        >
          {i < step ? "✓" : i === step ? "●" : "○"} {x}
        </div>
      ))}
    </div>
  );
}
