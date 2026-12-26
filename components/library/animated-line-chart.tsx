"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function AnimatedLineChart({
  values = [16300, 26800, 19950, 37000, 32800, 48290],
}: { values?: number[] } = {}) {
  const [open, setOpen] = useState(false);
  const months = ["Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const [n, setN] = useState(5);
  const data = open ? [12450, 20100, 18600, 21110, 34600, 39210] : values;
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
        <motion.polyline
          initial={false}
          animate={{
            points: data
              .map((v, i) => 15 + i * 41 + "," + (98 - v / 615))
              .join(" "),
          }}
          fill="none"
          stroke="#fc561b"
          strokeWidth="3"
        />
        {data.map((v, i) => (
          <g key={i} onPointerEnter={() => setN(i)} onClick={() => setN(i)}>
            <motion.circle
              initial={false}
              cx={15 + i * 41}
              animate={{ cy: 98 - v / 615 }}
              r={i === n ? 5 : 3}
              fill="#141414"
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
      <button
        type="button"
        className="text-xs font-normal text-zinc-500 mt-1"
        onClick={() => setOpen(!open)}
      >
        {open ? "Prior year" : "This year"} ⇄
      </button>
    </div>
  );
}
