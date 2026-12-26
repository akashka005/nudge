"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function QuantityStepper() {
  const [n, setN] = useState(1);
  return (
    <div className="flex items-center gap-2 rounded-full bg-white p-1.5 shadow">
      <button
        type="button"
        className="inline-grid size-9 shrink-0 place-items-center rounded-full bg-zinc-100 text-zinc-900 hover:bg-zinc-200"
        disabled={!n}
        onClick={() => setN(n - 1)}
      >
        −
      </button>
      <motion.output
        key={n}
        initial={{ y: 5, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="w-10 text-center text-black"
      >
        {n}
      </motion.output>
      <button
        type="button"
        className="inline-grid size-9 shrink-0 place-items-center rounded-full bg-zinc-100 text-zinc-900 hover:bg-zinc-200"
        onClick={() => setN(n + 1)}
      >
        +
      </button>
    </div>
  );
}
