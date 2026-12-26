"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function InteractiveSculpture() {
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
      style={{ perspective: 420 }}
    >
      {Array.from({ length: 20 }, (_, i) => (
        <motion.span
          key={i}
          className="absolute size-28 rounded-full border-2 border-orange-400"
          animate={{
            rotateX: point.y + i * 3,
            rotateY: point.x + i * 5,
            z: i * 5,
          }}
        />
      ))}
    </div>
  );
}
