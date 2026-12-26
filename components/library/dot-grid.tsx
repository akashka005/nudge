"use client";
import { useState } from "react";

export default function DotGrid() {
  const [point, setPoint] = useState({ x: 50, y: 50 });
  function movePoint(e: React.PointerEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    setPoint({
      x: ((e.clientX - r.left) * 100) / r.width,
      y: ((e.clientY - r.top) * 100) / r.height,
    });
  }

  return (
    <div
      className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm grid place-items-center"
      onPointerMove={movePoint}
    >
      {Array.from({ length: 252 }, (_, i) => {
        const x = 5 + (i % 18) * 5.25,
          y = 8 + Math.floor(i / 18) * 6.4;
        return (
          <span
            key={i}
            className="absolute size-1 rounded-full bg-violet-300 transition-transform"
            style={{
              top: y + "%",
              left: x + "%",
              transform:
                "scale(" +
                (1 +
                  3 *
                    Math.exp(
                      -((point.x - x) ** 2 + (point.y - y) ** 2) / 155,
                    )) +
                ")",
            }}
          />
        );
      })}
    </div>
  );
}
