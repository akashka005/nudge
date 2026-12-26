"use client";
import { useState } from "react";

export default function Sparkline({
  data = [14, 21, 12, 29, 13, 21, 30, 28, 40],
}: { data?: number[] } = {}) {
  const [n, setN] = useState(0);
  const dx = 120 / (data.length - 1);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex items-center justify-between gap-2">
      <span>
        Visitors
        <br />
        <b className="text-2xl">{data[n]}</b>
      </span>
      <svg
        viewBox="0 0 120 48"
        className="w-32"
        onPointerMove={(e) =>
          setN(
            Math.round(
              Math.min(
                1,
                Math.max(
                  0,
                  (e.clientX - e.currentTarget.getBoundingClientRect().left) /
                    e.currentTarget.clientWidth,
                ),
              ) *
                (data.length - 1),
            ),
          )
        }
      >
        <polyline
          stroke="#059881"
          strokeWidth="2"
          fill="none"
          points={data.map((v, i) => i * dx + "," + (46 - v)).join(" ")}
        />
        <circle r="3" cx={n * dx} cy={46 - data[n]} />
      </svg>
    </div>
  );
}
