"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function KineticTypography() {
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
      className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm grid place-items-center font-black text-orange-500"
    >
      <div>
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            className="text-5xl leading-[.83] tracking-tighter"
            animate={{ skewX: point.x * 0.5 - 25, x: (i - 1) * (point.y - 50) }}
          >
            MOVE
          </motion.div>
        ))}
      </div>
    </div>
  );
}
