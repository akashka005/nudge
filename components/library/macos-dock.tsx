"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function MacosDock() {
  const [s, setS] = useState("");
  const apps = ["Notes", "Studio", "Files", "Mail", "Music"],
    colors = ["#ec7933", "#855de1", "#2bbabb", "#3090ff", "#e34283"];
  const [n, setN] = useState(-1);
  return (
    <nav
      className="flex items-center gap-2 h-16 rounded-2xl border border-white bg-white/80 px-3 shadow-lg"
      onPointerLeave={() => setN(-1)}
    >
      {["✎", "✦", "☁", "✉", "♫"].map((v, i) => (
        <motion.button
          type="button"
          key={i}
          aria-label={apps[i]}
          className="relative size-9 rounded-xl text-xl text-white"
          style={{ background: colors[i] }}
          onPointerEnter={() => setN(i)}
          onFocus={() => setN(i)}
          onClick={() => setS(apps[i])}
          animate={{
            scale: i === n ? 1.44 : Math.abs(i - n) === 1 ? 1.08 : 1,
            y: i === n ? -13 : 0,
          }}
        >
          {v}
          {s === apps[i] && (
            <span className="absolute -bottom-2 left-4 size-1 rounded-full bg-black" />
          )}
        </motion.button>
      ))}
    </nav>
  );
}
