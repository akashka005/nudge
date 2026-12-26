"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function SpatialTabs() {
  const [n, setN] = useState(0);

  return (
    <div
      className="relative w-[90%] max-w-[270px] text-sm text-zinc-900 relative flex h-40 justify-center"
      style={{ perspective: 500 }}
    >
      {["Work", "Notes", "Files"].map((x, i) => (
        <motion.button
          type="button"
          key={x}
          className="absolute h-28 w-40 rounded-xl p-3 text-left text-white shadow-xl"
          style={{
            background: ["#7449d8", "#ff581e", "#0d9488"][i],
            zIndex: i === n ? 4 : 1,
          }}
          animate={{
            x: (i - 1) * 50,
            z: i === n ? 30 : -65,
            y: n === i ? 33 : 0,
            rotateY: (1 - i) * 15,
          }}
          onClick={() => setN(i)}
        >
          {x}
        </motion.button>
      ))}
    </div>
  );
}
