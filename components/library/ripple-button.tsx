"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function RippleButton() {
  const [n, setN] = useState(0);
  const [point, setPoint] = useState({ x: 50, y: 50 });

  return (
    <button
      type="button"
      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500 relative overflow-hidden"
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        setPoint(
          e.detail
            ? { x: e.clientX - r.left, y: e.clientY - r.top }
            : { x: r.width / 2, y: r.height / 2 },
        );
        setN(n + 1);
      }}
    >
      Make waves
      {n > 0 && (
        <motion.span
          key={n}
          style={{ left: point.x, top: point.y }}
          className="absolute size-2 -translate-1/2 rounded-full bg-white"
          initial={{ scale: 0, opacity: 0.75 }}
          animate={{ scale: 44, opacity: 0 }}
          transition={{ duration: 0.65 }}
        />
      )}
    </button>
  );
}
