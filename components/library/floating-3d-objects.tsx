"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function Floating3dObjects() {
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
      className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm"
      onPointerMove={movePoint}
      style={{ perspective: 360 }}
    >
      {[0, 1, 2, 3, 4].map((i) => (
        <motion.span
          className="absolute size-16 rounded-full shadow-xl"
          key={i}
          style={{
            left: 8 + i * 17 + "%",
            top: 45 + (i % 2) * 45,
            background:
              "radial-gradient(circle at 30% 20%,white,#9279ff 22%,#27145a 80%)",
          }}
          animate={{
            x: (point.x - 50) * i * 0.2,
            y: (point.y - 50) * i * 0.25,
            z: i * 30,
          }}
        />
      ))}
    </div>
  );
}
