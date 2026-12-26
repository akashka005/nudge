"use client";
import { useState } from "react";

export default function RadialGauge() {
  const [score, setScore] = useState(62);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] text-center">
      <svg viewBox="0 0 180 90">
        <path
          d="M12 84A78 78 0 0 1 168 84"
          fill="none"
          stroke="#eee"
          strokeWidth="11"
        />
        <path
          d="M12 84A78 78 0 0 1 168 84"
          fill="none"
          stroke={score > 80 ? "#f45" : "#0c9"}
          strokeWidth="11"
          pathLength="100"
          strokeDasharray={score + " 100"}
        />
        <text x="90" y="76" textAnchor="middle" fontSize="30">
          {score}%
        </text>
      </svg>
      <input
        className="mt-3"
        aria-label="Utilization"
        type="range"
        value={score}
        onChange={(e) => setScore(+e.target.value)}
      />
    </div>
  );
}
