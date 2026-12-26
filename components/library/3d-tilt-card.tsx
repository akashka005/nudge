"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Wifi as IWifi } from "lucide-react";

export default function ThreeDTiltCard() {
  const [point, setPoint] = useState({ x: 50, y: 50 });
  function movePoint(e: React.PointerEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    setPoint({
      x: ((e.clientX - r.left) * 100) / r.width,
      y: ((e.clientY - r.top) * 100) / r.height,
    });
  }

  return (
    <motion.div
      onPointerMove={movePoint}
      onPointerLeave={() => setPoint({ x: 50, y: 50 })}
      animate={{
        rotateY: (point.x - 50) * 0.42,
        rotateX: (50 - point.y) * 0.4,
      }}
      style={{ transformPerspective: 550 }}
      className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] bg-[radial-gradient(ellipse_at_70%_20%,#ffae73,transparent_45%),radial-gradient(ellipse_at_20%_90%,#3730a3,transparent_55%),linear-gradient(45deg,#c7d2fe,#ec4899)] h-40 text-white!"
    >
      <div className="flex items-center justify-between gap-2">
        <b>nudge</b>
        <IWifi size={22} />
      </div>
      <p className="mt-12 font-mono text-lg">•••• •••• 0422</p>
      <p className="text-[10px] font-semibold tracking-widest uppercase mt-2">
        Studio member
      </p>
    </motion.div>
  );
}
