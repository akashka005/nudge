"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function PageTransitionLoader() {
  const [n, setN] = useState(0);

  return (
    <div className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm grid place-items-center bg-white">
      <button
        type="button"
        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
        onClick={() => setN(n + 1)}
      >
        Page {n + 1} →
      </button>
      {n > 0 && (
        <motion.div
          key={n}
          className="absolute inset-0 grid place-items-center pointer-events-none bg-orange-500 text-xl text-white"
          initial={{ y: "100%" }}
          animate={{ y: ["100%", "0%", "0%", "-100%"] }}
          transition={{ duration: 1.15 }}
        >
          Loading…
        </motion.div>
      )}
    </div>
  );
}
