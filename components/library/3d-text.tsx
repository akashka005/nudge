"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function ThreeDText() {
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
      <motion.span
        animate={{ rotateY: point.x - 50, rotateX: 50 - point.y }}
        style={{
          transformPerspective: 500,
          textShadow: Array.from(
            { length: 12 },
            (_, i) => i + "px " + i + "px #b62c12",
          ).join(","),
        }}
        className="text-6xl font-black tracking-tighter text-orange-500"
      >
        Nudge
      </motion.span>
    </div>
  );
}
