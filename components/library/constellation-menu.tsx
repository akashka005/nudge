"use client";
import { useState } from "react";

export default function ConstellationMenu() {
  const [n, setN] = useState(0);
  const stars = [
    [120, 90],
    [34, 48],
    [178, 25],
    [206, 117],
    [63, 148],
  ];
  return (
    <div className="relative h-44 w-60">
      <svg className="absolute inset-0 size-full">
        {stars.map(([x, y], i) => (
          <line
            key={i}
            x1={x}
            y1={y}
            x2={stars[n][0]}
            y2={stars[n][1]}
            stroke="#7768ac"
          />
        ))}
      </svg>
      {stars.map(([x, y], i) => (
        <button
          type="button"
          key={i}
          className="absolute -translate-1/2 rounded-full bg-indigo-950 px-2 py-1 text-xs text-white aria-pressed:bg-indigo-500"
          aria-pressed={n === i}
          style={{ left: x, top: y }}
          onClick={() => setN(i)}
        >
          {["Home", "Work", "Info", "Lab", "Play"][i]}
        </button>
      ))}
    </div>
  );
}
