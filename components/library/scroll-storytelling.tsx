"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function ScrollStorytelling() {
  const [n, setN] = useState(0);

  return (
    <div
      tabIndex={0}
      aria-label="Scroll preview"
      className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm overflow-y-auto! overscroll-contain"
      onScroll={(e) =>
        setN(
          e.currentTarget.scrollTop /
            Math.max(
              1,
              e.currentTarget.scrollHeight - e.currentTarget.clientHeight,
            ),
        )
      }
    >
      <div className="relative h-[740px]">
        <div className="sticky top-0 h-[210px] overflow-hidden">
          <div className="bg-[#101017] text-white absolute inset-0 p-6">
            <p className="text-[10px] font-semibold tracking-widest uppercase">
              Chapter {1 + Math.floor(n * 3.99)} / 04
            </p>
            <motion.p
              key={Math.floor(n * 3.99)}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-6 font-serif text-3xl"
            >
              {
                [
                  "We left before dawn.",
                  "The paths grew wild.",
                  "Then the clouds parted.",
                  "Home, at last.",
                ][Math.floor(n * 3.99)]
              }
            </motion.p>
          </div>
          <span className="absolute right-3 bottom-3 rounded-full bg-black/55 px-3 py-1 text-xs text-white">
            Scroll ↓
          </span>
        </div>
      </div>
    </div>
  );
}
