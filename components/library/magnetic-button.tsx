"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { ArrowUpRight as IArrowUpRight } from "lucide-react";

export default function MagneticButton({
  label = "Get started",
  onPress,
}: { label?: string; onPress?: () => void } = {}) {
  const [n, setN] = useState(0);
  const [point, setPoint] = useState({ x: 50, y: 50 });
  function movePoint(e: React.PointerEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    setPoint({
      x: ((e.clientX - r.left) * 100) / r.width,
      y: ((e.clientY - r.top) * 100) / r.height,
    });
  }

  return (
    <motion.button
      type="button"
      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
      onPointerMove={movePoint}
      onPointerLeave={() => setPoint({ x: 50, y: 50 })}
      animate={{ x: (point.x - 50) * 0.38, y: (point.y - 50) * 0.35 }}
      transition={{ type: "spring", stiffness: 320, damping: 16 }}
      whileTap={{ scale: 0.93 }}
      onClick={() => {
        setN(n + 1);
        onPress?.();
      }}
    >
      {n ? "Nudged × " + n : label}
      <IArrowUpRight size={16} />
    </motion.button>
  );
}
