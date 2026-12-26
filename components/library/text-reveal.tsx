"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function TextReveal({
  text = "Make every word count.",
}: { text?: string } = {}) {
  const [n, setN] = useState(0);

  return (
    <button
      type="button"
      onClick={() => setN(n + 1)}
      key={n}
      className="w-[85%] max-w-52 text-left font-serif text-4xl leading-none text-black"
    >
      {text.split(" ").map((t, i) => (
        <motion.span
          key={i}
          initial={{ opacity: 0, y: 22 }}
          whileInView={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.1 }}
          className="mr-2 inline-block"
        >
          {t}
        </motion.span>
      ))}
    </button>
  );
}
