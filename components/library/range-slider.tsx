"use client";
import { useState } from "react";

export default function RangeSlider() {
  const [score, setScore] = useState(62);
  const [n, setN] = useState(18);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        Budget{" "}
        <output>
          ${n} – ${score}
        </output>
      </div>
      <div className="relative h-10">
        <div className="absolute inset-x-0 top-5 h-1 rounded bg-zinc-200">
          <div
            className="absolute h-full bg-orange-500"
            style={{ left: n + "%", width: score - n + "%" }}
          />
        </div>
        {[n, score].map((x, i) => (
          <input
            key={i}
            aria-label={i ? "Maximum" : "Minimum"}
            type="range"
            value={x}
            onChange={(e) =>
              i
                ? setScore(Math.max(n + 1, +e.target.value))
                : setN(Math.min(score - 1, +e.target.value))
            }
            className="pointer-events-none absolute top-3 w-full appearance-none bg-transparent accent-orange-600 [&::-webkit-slider-thumb]:pointer-events-auto [&::-moz-range-thumb]:pointer-events-auto"
          />
        ))}
      </div>
    </div>
  );
}
