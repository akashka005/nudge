"use client";
import { useState } from "react";

export default function ContributionHeatmap() {
  const [n, setN] = useState(0);
  const count = (i: number) => ((i * 37) % 11) % 8;
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <p>
        Activity · {count(n)} commits on day {n + 1}
      </p>
      <div className="mt-3 grid grid-flow-col grid-rows-7 gap-1">
        {Array.from({ length: 119 }, (_, i) => (
          <button
            type="button"
            key={i}
            aria-label={"Day " + (i + 1)}
            onPointerEnter={() => setN(i)}
            onClick={() => setN(i)}
            className="aspect-square rounded-xs bg-emerald-700"
            style={{ opacity: 0.09 + count(i) * 0.12 }}
          />
        ))}
      </div>
    </div>
  );
}
