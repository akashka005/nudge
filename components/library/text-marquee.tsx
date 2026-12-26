"use client";
import { motion } from "motion/react";

export default function TextMarquee({
  text = "Studio Nudge ✳ ",
}: { text?: string } = {}) {
  return (
    <div className="w-full overflow-hidden">
      <motion.div
        className="flex w-max whitespace-nowrap font-serif text-5xl text-black italic"
        animate={{ x: ["0%", "-50%"] }}
        transition={{ ease: "linear", duration: 10, repeat: Infinity }}
      >
        {[0, 1].map((i) => (
          <span key={i}>{text.repeat(3)}</span>
        ))}
      </motion.div>
    </div>
  );
}
