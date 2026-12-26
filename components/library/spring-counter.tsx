"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Minus, Plus } from "lucide-react";

export default function SpringCounter({ initial = 12 }: { initial?: number }) {
  const [count, setCount] = useState(initial);
  const [direction, setDirection] = useState(1);
  const reduce = useReducedMotion();
  function step(delta: number) {
    setDirection(delta);
    setCount((c) => c + delta);
  }
  const control = (delta: number) => (
    <motion.button
      type="button"
      aria-label={delta > 0 ? "Increase" : "Decrease"}
      onClick={() => step(delta)}
      whileTap={{ scale: 0.91, y: 2 }}
      className="grid size-[52px] cursor-pointer place-items-center rounded-full bg-linear-to-b from-white/20 to-white/0 shadow-[inset_0_1px_2px_#fffc,0_2px_4px_#9c27097a]"
    >
      {delta > 0 ? <Plus size={24} /> : <Minus size={24} />}
    </motion.button>
  );
  return (
    <div className="flex items-center rounded-full bg-[linear-gradient(#ff9866,#ff551a_40%,#fc4309)] p-2 text-white shadow-[inset_0_2px_2px_#ffffff90,0_4px_0_#ca3d12,0_8px_10px_-3px_#b33d1855,0_18px_24px_-10px_#f95d2c77]">
      {control(-1)}
      <output className="relative grid h-13 min-w-[76px] place-items-center overflow-hidden text-[30px] font-semibold tracking-[-.045em] tabular-nums">
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <motion.span
            key={count}
            custom={direction}
            variants={{
              enter: (d) => ({ y: reduce ? 0 : d * 34, opacity: 0 }),
              exit: (d) => ({ y: reduce ? 0 : d * -34, opacity: 0 }),
            }}
            initial="enter"
            animate={{ y: 0, opacity: 1 }}
            exit="exit"
            transition={{ type: "spring", stiffness: 460, damping: 24 }}
          >
            {count}
          </motion.span>
        </AnimatePresence>
      </output>
      {control(1)}
    </div>
  );
}
