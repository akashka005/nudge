"use client";
import { useState } from "react";

export default function BlueprintGrid() {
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
      className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm rounded-none! bg-blue-700 text-white"
      style={{
        backgroundImage:
          "linear-gradient(#fff3 1px,transparent 1px),linear-gradient(90deg,#fff3 1px,transparent 1px)",
        backgroundSize: "20px 20px",
      }}
      onPointerMove={movePoint}
    >
      <div
        className="absolute inset-x-0 border-t border-dashed"
        style={{ top: point.y + "%" }}
      />
      <div
        className="absolute inset-y-0 border-l border-dashed"
        style={{ left: point.x + "%" }}
      />
      <code className="absolute bottom-4 left-4">
        X {point.x.toFixed()} · Y {point.y.toFixed()}
      </code>
    </div>
  );
}
