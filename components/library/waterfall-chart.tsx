"use client";
import { useState } from "react";

export default function WaterfallChart() {
  const [n, setN] = useState(0);
  const vals = [32, 20, -17, -6, 29],
    base = [0, 32, 35, 29, 0];
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <b>Net change · {vals[n]}k</b>
      <div className="flex items-center justify-between gap-2 mt-3 items-end!">
        {vals.map((v, i) => (
          <button
            type="button"
            key={i}
            onPointerEnter={() => setN(i)}
            onClick={() => setN(i)}
            className="flex flex-1 flex-col text-xs"
          >
            <span className="relative mb-2 h-28 w-full">
              <span
                className="absolute inset-x-0 rounded"
                style={{
                  bottom: base[i] * 2,
                  height: Math.abs(v) * 2,
                  background:
                    v < 0 ? "#e96842" : i === 4 ? "#282828" : "#52bb96",
                }}
              />
            </span>
            {["Start", "Sales", "Costs", "Tax", "End"][i]}
          </button>
        ))}
      </div>
    </div>
  );
}
