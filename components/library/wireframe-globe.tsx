"use client";
import { useState } from "react";

export default function WireframeGlobe() {
  const [n, setN] = useState(0);

  return (
    <svg
      className="size-44 touch-none cursor-grab"
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        if (e.buttons) setN(n + e.movementX);
      }}
      viewBox="-100 -100 200 200"
      fill="none"
      stroke="#fff"
      strokeWidth=".65"
    >
      <g transform={"rotate(" + n * 0.2 + ")"}>
        {Array.from({ length: 18 }, (_, i) => (
          <g key={i}>
            <ellipse
              rx={Math.abs(96 * Math.cos((i * Math.PI) / 18 + n * 0.01))}
              ry={96}
            />
            <ellipse
              cy={i * 10 - 85}
              rx={Math.sqrt(96 ** 2 - (i * 10 - 85) ** 2)}
              ry="6"
            />
          </g>
        ))}
      </g>
    </svg>
  );
}
