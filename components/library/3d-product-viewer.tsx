"use client";
import { useState } from "react";

export default function ThreeDProductViewer() {
  const [point, setPoint] = useState({ x: 50, y: 50 });

  return (
    <div
      className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm grid place-items-center touch-none"
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        if (e.buttons)
          setPoint({ x: point.x + e.movementX, y: point.y - e.movementY });
      }}
    >
      <div
        className="relative size-24 cursor-grab"
        style={{
          transformStyle: "preserve-3d",
          transform:
            "perspective(500px) rotateX(" +
            (-25 + point.y - 50) +
            "deg) rotateY(" +
            (point.x * 2 - 65) +
            "deg)",
        }}
      >
        {["#fc5212", "#f99759", "#d64b12", "#e68333", "#ffba87", "#b33c18"].map(
          (color, i) => (
            <div
              key={i}
              className="absolute inset-0 grid place-items-center border border-white/30 text-3xl font-bold text-white"
              style={{
                background: color,
                transform:
                  (i < 4
                    ? "rotateY(" + 90 * i + "deg)"
                    : "rotateX(" + (i === 4 ? 90 : -90) + "deg)") +
                  " translateZ(48px)",
              }}
            >
              n.
            </div>
          ),
        )}
      </div>
    </div>
  );
}
