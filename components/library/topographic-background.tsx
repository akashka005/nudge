"use client";
import { motion } from "motion/react";

export default function TopographicBackground() {
  return (
    <svg
      className="size-full"
      viewBox="0 0 320 220"
      preserveAspectRatio="xMidYMid slice"
    >
      {Array.from({ length: 35 }, (_, i) => (
        <motion.path
          key={i}
          d={
            "M 0 -" +
            (10 + 6 * i) +
            " Q " +
            (48 + 8 * i) +
            " -12 " +
            (14 + 5 * i) +
            " 10 T 0 " +
            (16 + 4 * i) +
            " T -" +
            (12 + i * 4) +
            " 0 T 0 -" +
            (10 + 6 * i) +
            "Z"
          }
          fill="none"
          stroke="#b5faca"
          strokeWidth=".65"
          animate={{
            x: [125, 184, 125],
            y: [90, 123, 90],
            rotate: [-20, 40, -20],
          }}
          transition={{ duration: 14, repeat: Infinity }}
        />
      ))}
    </svg>
  );
}
