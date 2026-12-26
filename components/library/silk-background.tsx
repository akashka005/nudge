"use client";
import { motion } from "motion/react";

export default function SilkBackground() {
  return (
    <div className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm">
      <motion.div
        className="absolute -inset-28"
        style={{
          background:
            "repeating-radial-gradient(ellipse at 5% 85%,#0f0325,#673eb1 7%,#ebbfff 11%,#492166 14%,#170933 22%)",
          filter: "blur(6px)",
        }}
        animate={{
          skewX: [12, -24, 12],
          scaleY: [1, 1.45, 1],
          rotate: [0, 26, 0],
        }}
        transition={{ duration: 9, repeat: Infinity }}
      />
    </div>
  );
}
