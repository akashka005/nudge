"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function KineticGrid() {
  const [n, setN] = useState(0);

  return (
    <div className="grid grid-cols-6 gap-1">
      {Array.from({ length: 30 }, (_, i) => (
        <motion.button
          type="button"
          aria-label={"Tile " + (i + 1)}
          key={i}
          className="size-7 rounded-md"
          onPointerEnter={() => setN(i)}
          onClick={() => setN(i)}
          animate={{
            scale: i === n ? 1.7 : 0.87,
            x: Math.sign((i % 6) - (n % 6)) * 10,
            y: Math.sign(Math.floor(i / 6) - Math.floor(n / 6)) * 10,
            backgroundColor: i === n ? "#ff7030" : "#6654b2",
          }}
        />
      ))}
    </div>
  );
}
