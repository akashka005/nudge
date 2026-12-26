"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function RadarChart() {
  const [open, setOpen] = useState(false);
  function points(v: number[]) {
    return v
      .map((r, i) =>
        [Math.sin(i * 1.257) * r * 68, -Math.cos(i * 1.257) * r * 68].join(","),
      )
      .join(" ");
  }
  return (
    <button
      type="button"
      className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]"
      onClick={() => setOpen(!open)}
    >
      <svg viewBox="0 0 240 175" className="w-full">
        <g transform="translate(120 88)">
          {[0.25, 0.5, 0.75, 1].map((k) => (
            <polygon
              key={k}
              fill="none"
              stroke="#ddd"
              points={points([k, k, k, k, k])}
            />
          ))}
          <motion.polygon
            initial={false}
            animate={{
              points: points(
                open ? [0.4, 0.9, 0.6, 0.4, 1] : [0.9, 0.6, 0.8, 0.7, 0.5],
              ),
            }}
            stroke="#6844ee"
            fill="#6844ee55"
          />
          {["Speed", "Scale", "Quality", "Value", "Design"].map((x, i) => (
            <text
              key={i}
              fontSize="10"
              textAnchor="middle"
              x={85 * Math.sin(i * 1.257)}
              y={-80 * Math.cos(i * 1.257) + 4}
            >
              {x}
            </text>
          ))}
        </g>
      </svg>
    </button>
  );
}
