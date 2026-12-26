"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function ElasticButton() {
  const [n, setN] = useState(0);

  return (
    <motion.button
      type="button"
      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500 bg-orange-600!"
      whileHover={{ scale: 1.1 }}
      whileTap={{ scaleX: 1.32, scaleY: 0.65 }}
      transition={{ type: "spring", stiffness: 430, damping: 9 }}
      onClick={() => setN(n + 1)}
    >
      {n ? "Boing × " + n : "Press me"}
    </motion.button>
  );
}
