"use client";
import { useState } from "react";

export default function SankeyDiagram() {
  const [n, setN] = useState(0);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <div>
        {
          ["Organic → Trial · 60", "Organic → Visit · 20", "Paid → Visit · 40"][
            n
          ]
        }
      </div>
      <svg viewBox="0 0 240 145" className="mt-3 w-full">
        {[
          "M10 32 C145 32 100 32 230 32",
          "M10 72 C145 72 100 92 230 92",
          "M10 122 C145 122 100 122 230 122",
        ].map((d, i) => (
          <path
            key={d}
            d={d}
            strokeWidth={[60, 20, 40][i]}
            stroke={i === n ? "#f97436" : "#e7e4fc"}
            fill="none"
            onPointerEnter={() => setN(i)}
            onClick={() => setN(i)}
          />
        ))}
        {[0, 230].map((x) => (
          <g key={x} fill="#31234a">
            <rect x={x} width="10" height={x ? 62 : 82} />
            <rect x={x} width="10" y={x ? 82 : 102} height={x ? 60 : 40} />
          </g>
        ))}
      </svg>
    </div>
  );
}
