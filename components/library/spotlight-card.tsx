"use client";
import { useState } from "react";
import { Zap as IZap } from "lucide-react";

export default function SpotlightCard() {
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
      onPointerMove={movePoint}
      style={{
        background:
          "radial-gradient(circle 120px at " +
          point.x +
          "% " +
          point.y +
          "%,#55418b,#15151c)",
      }}
      className="relative w-[90%] max-w-[270px] rounded-[20px] bg-zinc-950 p-4 text-left text-sm text-zinc-50 shadow-xl border border-white/20 py-8!"
    >
      <IZap />
      <h3 className="text-xl font-semibold leading-tight tracking-tight mt-6">
        Light speed
      </h3>
      <span className="text-xs text-white/70">
        Deploy a preview in seconds.
      </span>
    </div>
  );
}
