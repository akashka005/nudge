"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function CursorTrail() {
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
      Move your cursor
      {Array.from({ length: 12 }, (_, i) => (
        <motion.span
          key={i}
          className="pointer-events-none absolute size-5 rounded-full"
          style={{ background: "hsl(" + (i * 14 + 170) + " 95% 70%)" }}
          animate={{
            left: point.x + "%",
            top: point.y + "%",
            scale: 1 - i * 0.07,
          }}
          transition={{ type: "spring", stiffness: 400 - i * 29, damping: 18 }}
        />
      ))}
    </div>
  );
}
