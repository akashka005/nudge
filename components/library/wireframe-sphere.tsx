"use client";
import { motion } from "motion/react";

export default function WireframeSphere() {
  return (
    <motion.svg
      viewBox="-100 -100 200 200"
      className="size-44"
      animate={{ rotate: 360 }}
      transition={{ duration: 24, ease: "linear", repeat: Infinity }}
      fill="none"
      stroke="#b5a2ff"
      strokeWidth=".7"
    >
      {Array.from({ length: 20 }, (_, i) => (
        <g key={i}>
          <ellipse rx={Math.abs(Math.cos(i * 0.157) * 96)} ry="96" />
          <ellipse
            rx={Math.sqrt(96 ** 2 - (i * 9 - 85) ** 2)}
            ry="9"
            cy={i * 9 - 85}
          />
        </g>
      ))}
    </motion.svg>
  );
}
