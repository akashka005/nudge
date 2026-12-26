"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function SwipeActions() {
  const [n, setN] = useState(0);
  const [open, setOpen] = useState(false);

  return open ? (
    <button
      type="button"
      className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
      onClick={() => setOpen(false)}
    >
      Undo archive
    </button>
  ) : (
    <div className="relative w-[90%] max-w-[270px] text-sm text-zinc-900 overflow-hidden rounded-2xl bg-orange-500">
      <button
        type="button"
        className="absolute inset-y-0 right-2 text-xs text-white"
        onClick={() => setOpen(true)}
      >
        Archive
      </button>
      <motion.div
        drag="x"
        dragConstraints={{ left: -82, right: 0 }}
        style={{ touchAction: "pan-y" }}
        animate={{ x: n }}
        onDragEnd={(_, p) => setN(p.offset.x < -26 ? -82 : 0)}
        className="flex items-center justify-between gap-2 relative rounded-2xl bg-white p-4"
      >
        <span>Weekly digest</span>
        <button
          type="button"
          aria-label="Toggle actions"
          onClick={() => setN(n ? 0 : -82)}
        >
          ···
        </button>
      </motion.div>
    </div>
  );
}
