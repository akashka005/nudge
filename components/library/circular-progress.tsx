"use client";
import { useState } from "react";

export default function CircularProgress() {
  const [score, setScore] = useState(62);

  return (
    <div className="flex flex-col gap-2 items-center">
      <div className="relative">
        <svg className="size-32 -rotate-90" viewBox="0 0 100 100">
          <circle
            cx="50"
            cy="50"
            r="43"
            fill="none"
            stroke="#ddd"
            strokeWidth="7"
          />
          <circle
            cx="50"
            cy="50"
            r="43"
            fill="none"
            stroke="#121212"
            strokeLinecap="round"
            strokeWidth="7"
            pathLength="100"
            strokeDasharray={score + " 100"}
          />
        </svg>
        <b className="absolute inset-0 grid place-items-center text-xl">
          {score}%
        </b>
      </div>
      <input
        aria-label="Progress"
        type="range"
        value={score}
        onChange={(e) => setScore(+e.target.value)}
      />
    </div>
  );
}
