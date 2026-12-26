"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function GravityMenu() {
  const [s, setS] = useState("");
  const [open, setOpen] = useState(true);
  return (
    <div className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm grid place-items-center">
      <button
        type="button"
        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500 z-10"
        onClick={() => setOpen(!open)}
      >
        {s || "Gravity"}
      </button>
      {["Files", "Play", "Edit", "Help"].map((x, i) => (
        <motion.button
          type="button"
          key={x}
          drag
          dragSnapToOrigin
          className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200 absolute touch-none shadow-lg"
          animate={{
            x: open ? Math.sin((i * Math.PI) / 2) * 92 : 0,
            y: open ? Math.cos((i * Math.PI) / 2) * 68 : 0,
            opacity: open ? 1 : 0,
          }}
          transition={{ type: "spring", stiffness: 210, damping: 9 }}
          onClick={() => {
            setS(x);
            setOpen(false);
          }}
        >
          {x}
        </motion.button>
      ))}
    </div>
  );
}
