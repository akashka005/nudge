"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";

export default function AnimatedBreadcrumbs() {
  const path = ["Home", "Work", "Nudge"];
  const [n, setN] = useState(1);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs">
        <AnimatePresence>
          {path.slice(0, n + 1).map((t, i) => (
            <motion.button
              type="button"
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              onClick={() => setN(i)}
              key={t}
            >
              {i ? " / " : ""}
              {t}
            </motion.button>
          ))}
        </AnimatePresence>
      </nav>
      <button
        type="button"
        className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200 mt-5"
        onClick={() => setN((n + 1) % path.length)}
      >
        {n === 2 ? "← Home" : "Open " + path[n + 1] + " →"}
      </button>
    </div>
  );
}
