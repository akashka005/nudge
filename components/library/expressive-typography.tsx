"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function ExpressiveTypography() {
  const [point, setPoint] = useState({ x: 50, y: 50 });
  function movePoint(e: React.PointerEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    setPoint({
      x: ((e.clientX - r.left) * 100) / r.width,
      y: ((e.clientY - r.top) * 100) / r.height,
    });
  }

  return (
    <span
      className="relative w-[90%] max-w-[270px] text-sm text-zinc-900 block text-4xl tracking-tighter"
      onPointerMove={movePoint}
    >
      {"Expressive".split("").map((x, i) => (
        <motion.span
          key={i}
          animate={{
            fontWeight: Math.max(200, 900 - Math.abs(point.x * 0.1 - i) * 180),
          }}
        >
          {x}
        </motion.span>
      ))}
      <br />
      typography.
    </span>
  );
}
