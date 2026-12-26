"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function ParticleField() {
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
      className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm"
    >
      {Array.from({ length: 80 }, (_, i) => (
        <motion.span
          key={i}
          className="absolute size-1 rounded-full bg-sky-200 shadow-[0_0_7px_cyan]"
          style={{ left: ((i * 73) % 99) + "%", top: ((i * i) % 97) + "%" }}
          animate={{
            x: [0, point.x - 50, 0],
            y: [0, -point.y * 0.45, 0],
            opacity: [0.2, 0.95, 0.2],
          }}
          transition={{
            duration: 2 + (i % 5),
            repeat: Infinity,
            delay: i * 0.03,
          }}
        />
      ))}
    </div>
  );
}
