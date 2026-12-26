"use client";
import { useState } from "react";

export default function VariableFontText() {
  const [score, setScore] = useState(62);

  return (
    <div className="relative w-[90%] max-w-[270px] text-sm text-zinc-900 text-center">
      <div
        style={{
          fontWeight: 100 + score * 8,
          transform: "scaleX(" + (0.65 + score * 0.005) + ")",
        }}
        className="text-5xl tracking-tighter"
      >
        AaBb
      </div>
      <input
        type="range"
        aria-label="Weight and width"
        value={score}
        className="mt-4 accent-zinc-950"
        onChange={(e) => setScore(+e.target.value)}
      />
    </div>
  );
}
