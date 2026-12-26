"use client";
import { motion } from "motion/react";

export default function MorphingLoader() {
  return (
    <motion.div
      role="status"
      aria-label="Loading"
      className="size-16 bg-orange-500"
      animate={{
        borderRadius: ["12%", "50%", "12%"],
        rotate: [0, 90, 180],
        scale: [1, 0.8, 1],
      }}
      transition={{ duration: 1.6, repeat: Infinity }}
    />
  );
}
