"use client";
import { useState } from "react";

export default function Interactive3dHero() {
  const [point, setPoint] = useState({ x: 50, y: 50 });
  function movePoint(e: React.PointerEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    setPoint({
      x: ((e.clientX - r.left) * 100) / r.width,
      y: ((e.clientY - r.top) * 100) / r.height,
    });
  }

  return (
    <section
      className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm grid place-items-center"
      onPointerMove={movePoint}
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
      <b className="absolute bottom-2 left-3">Move in 3D.</b>
    </section>
  );
}
