"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function MagneticCursor() {
  const [point, setPoint] = useState({ x: 50, y: 50 });
  const [n, setN] = useState(0);
  const [open, setOpen] = useState(false);
  function movePoint(e: React.PointerEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    setPoint({
      x: ((e.clientX - r.left) * 100) / r.width,
      y: ((e.clientY - r.top) * 100) / r.height,
    });
  }

  return (
    <div
      className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm grid place-items-center cursor-none"
      onPointerMove={movePoint}
    >
      <button
        type="button"
        onPointerEnter={() => setOpen(true)}
        onPointerLeave={() => setOpen(false)}
        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500 cursor-none!"
        onClick={() => setN(n + 1)}
      >
        Magnet {n || ""}
      </button>
      <motion.span
        className="pointer-events-none absolute size-5 -translate-1/2 rounded-full bg-orange-500"
        animate={{
          left: (open ? 50 + (point.x - 50) * 0.4 : point.x) + "%",
          top: (open ? 50 + (point.y - 50) * 0.4 : point.y) + "%",
          scale: open ? 1.7 : 1,
        }}
      />
    </div>
  );
}
