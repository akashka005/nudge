"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function LivingGlass() {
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
      className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm bg-[radial-gradient(ellipse_at_70%_20%,#ffae73,transparent_45%),radial-gradient(ellipse_at_20%_90%,#3730a3,transparent_55%),linear-gradient(45deg,#c7d2fe,#ec4899)] grid place-items-center"
      onPointerMove={movePoint}
    >
      <span className="text-5xl font-black tracking-tighter">LIVING</span>
      <motion.div
        className="absolute h-32 w-28 -translate-1/2 rounded-3xl border border-white/60 bg-white/10 shadow-[inset_0_0_13px_white] backdrop-blur-xs backdrop-saturate-200"
        animate={{
          left: point.x + "%",
          top: point.y + "%",
          rotate: point.x * 0.4 - 20,
        }}
        style={{
          background:
            "linear-gradient(" + point.x * 4 + "deg,#fff5,transparent)",
        }}
      />
    </div>
  );
}
