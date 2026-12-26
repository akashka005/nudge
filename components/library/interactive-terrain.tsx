"use client";
import { useState } from "react";

export default function InteractiveTerrain() {
  const [n, setN] = useState(0);

  return (
    <svg
      className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm cursor-grab touch-none"
      viewBox="0 0 300 200"
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        if (e.buttons) setN(n + e.movementX);
      }}
    >
      {Array.from({ length: 32 }, (_, i) => (
        <polyline
          key={i}
          stroke="#7dcbaa"
          fill="#10151d"
          points={Array.from({ length: 65 }, (_, j) => {
            const x = (j - 32) * (0.08 + i * 0.003),
              z = i * 0.12;
            return [
              150 + x * 60,
              65 +
                i * 4 -
                44 * Math.cos(x + n * 0.02) * Math.sin(z + x * 0.6) -
                19 * Math.sin(x * 3 + z + n * 0.03),
            ].join(",");
          }).join(" ")}
        />
      ))}
    </svg>
  );
}
