"use client";
import { useState } from "react";

export default function DependencyGraph() {
  const [n, setN] = useState(0);
  const names = ["App", "UI", "Motion", "React"],
    x = [140, 58, 222, 140],
    y = [26, 104, 104, 182];
  return (
    <div className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm">
      <svg className="size-full" viewBox="0 0 280 210">
        {[
          [0, 1],
          [0, 2],
          [1, 3],
          [2, 3],
        ].map(([i, j]) => (
          <line
            key={i + "-" + j}
            x1={x[i]}
            y1={y[i]}
            x2={x[j]}
            y2={y[j]}
            stroke={i === n || j === n ? "orange" : "#777"}
            strokeWidth={2}
          />
        ))}
        {names.map((t, i) => (
          <g onClick={() => setN(i)} key={i} className="cursor-pointer">
            <rect
              x={x[i] - 37}
              y={y[i] - 16}
              width={74}
              height={32}
              rx={10}
              fill={n === i ? "orange" : "white"}
            />
            <text x={x[i]} y={y[i] + 4} textAnchor="middle" fontSize="12">
              {t}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
