"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function MorphingModal() {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm grid place-items-center">
      <motion.div
        layout
        style={{ borderRadius: 21 }}
        className={
          open
            ? "relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]"
            : "inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
        }
      >
        {open ? (
          <>
            <h3 className="text-xl font-semibold leading-tight tracking-tight">
              Share project
            </h3>
            <p className="my-4">Anyone with this link can view.</p>
            <button
              type="button"
              className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
              onClick={() => setOpen(false)}
            >
              Close
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setOpen(true)}>
            Share ↗
          </button>
        )}
      </motion.div>
    </div>
  );
}
