"use client";
import { motion } from "motion/react";

export default function AuroraBackground() {
  return (
    <div className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm">
      {["#25e6d1", "#8264fe", "#9ded66"].map((color, i) => (
        <motion.div
          key={color}
          className="absolute h-28 w-60 rounded-full blur-2xl"
          style={{ background: color, top: i * 40, left: i * 60 - 40 }}
          animate={{
            rotate: [-30, 36, -30],
            x: [0, 65, 0],
            scaleY: [0.4, 1, 0.4],
          }}
          transition={{ duration: 5 + i, repeat: Infinity }}
        />
      ))}
    </div>
  );
}
