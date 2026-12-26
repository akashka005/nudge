"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function ParticleMorph() {
  const [open, setOpen] = useState(false);

  return (
    <button
      type="button"
      className="relative size-40"
      onClick={() => setOpen(!open)}
      aria-label="Morph particles"
    >
      {Array.from({ length: 144 }, (_, i) => (
        <motion.span
          className="absolute top-0 left-0 size-1.5 rounded-full bg-sky-300"
          key={i}
          animate={{
            x: open
              ? (i % 12) * 13
              : 78 + (60 + (i % 4) * 5) * Math.cos(i * 0.1745),
            y: open
              ? Math.floor(i / 12) * 13
              : 78 + (60 + (i % 4) * 5) * Math.sin(i * 0.1745),
          }}
          transition={{ delay: i * 0.002, type: "spring" }}
        />
      ))}
    </button>
  );
}
