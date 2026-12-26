"use client";
import { useState } from "react";
import { motion, AnimatePresence } from "motion/react";

export default function BottomSheet() {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm grid place-items-center">
      <button
        type="button"
        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
        onClick={() => setOpen(true)}
      >
        Open sheet
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            role="region"
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={0.6}
            onDragEnd={(_, p) => {
              if (p.offset.y > 40) setOpen(false);
            }}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            className="flex flex-col gap-2 absolute inset-x-0 bottom-0 rounded-t-2xl bg-white p-4 text-black shadow-xl"
          >
            <span className="mx-auto h-1 w-12 rounded-full bg-zinc-300" />
            <div className="flex items-center justify-between gap-2">
              Preferences{" "}
              <button
                type="button"
                aria-label="Close panel"
                onClick={() => setOpen(false)}
              >
                ✕
              </button>
            </div>
            <label>
              <input type="checkbox" defaultChecked /> Alerts
            </label>
            <label>
              <input type="checkbox" /> Weekly digest
            </label>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
