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

export default function StreamingMarkdown({
  text = "**Workspace ready**\nThree sources indexed. Use `search` to find a passage.",
}: { text?: string } = {}) {
  const p = useTicker(42, text.length + 40);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] max-h-48 overflow-auto whitespace-pre-wrap">
      {text
        .slice(0, p)
        .split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
        .map((v, i) =>
          v.startsWith("**") ? (
            <strong key={i}>{v.slice(2, -2)}</strong>
          ) : v.startsWith("`") ? (
            <code key={i} className="bg-orange-100">
              {v.slice(1, -1)}
            </code>
          ) : (
            v
          ),
        )}
      <span className="animate-pulse">▍</span>
    </div>
  );
}
