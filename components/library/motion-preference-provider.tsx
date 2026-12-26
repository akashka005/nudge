"use client";
import { useState } from "react";
import { motion, MotionConfig } from "motion/react";

export default function MotionPreferenceProvider({
  children,
}: { children?: React.ReactNode } = {}) {
  const [open, setOpen] = useState(false);

  return (
    <MotionConfig reducedMotion={open ? "always" : "user"}>
      {children ?? (
        <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
          <motion.span
            className="size-6 rounded-full bg-orange-500"
            animate={{ x: open ? 0 : [0, 150, 0] }}
            transition={{ repeat: open ? 0 : Infinity, duration: open ? 0 : 2 }}
          />
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={open}
              onChange={(e) => setOpen(e.target.checked)}
            />{" "}
            Reduce motion
          </label>
        </div>
      )}
    </MotionConfig>
  );
}
