"use client";
import { useState } from "react";

export default function InteractiveBarChart({
  values = [16300, 26800, 19950, 37000, 32800, 48290],
}: { values?: number[] } = {}) {
  const months = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const [n, setN] = useState(5);
  const data = values;
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <div className="flex items-center justify-between gap-2">
        <span>Total revenue</span>
        <span className="text-xs font-normal text-zinc-500">
          {months[n]} · ${data[n]}
        </span>
      </div>
      <svg
        viewBox="0 0 236 108"
        className="mt-3 w-full"
        role="img"
        aria-label="Monthly revenue"
      >
        {data.map((v, i) => (
          <g key={i} onPointerEnter={() => setN(i)} onClick={() => setN(i)}>
            <rect
              x={i * 41 + 3}
              width="25"
              rx="4"
              y={98 - v / 615}
              height={v / 615}
              fill={i === n ? "#111" : "#fb7c44"}
            />
            <rect x={i * 41} width="30" height="100" fill="transparent" />
          </g>
        ))}
      </svg>
      <div className="flex items-center justify-between gap-2">
        {months.map((m, i) => (
          <button
            type="button"
            className="text-xs"
            key={m}
            onClick={() => setN(i)}
          >
            {m}
          </button>
        ))}
      </div>
    </div>
  );
}
