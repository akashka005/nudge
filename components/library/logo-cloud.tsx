"use client";
import { motion } from "motion/react";

export default function LogoCloud({
  logos = ["✳ Orbit", "Forma", "↗ Peak", "Sola", "Oval®", "Noma."],
}: { logos?: string[] } = {}) {
  return (
    <div className="relative w-[90%] max-w-[270px] text-sm text-zinc-900 grid grid-cols-3 gap-4 text-center">
      {logos.map((x, i) => (
        <motion.span
          key={x}
          className="font-bold tracking-tight"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          transition={{ delay: i * 0.1 }}
        >
          {x}
        </motion.span>
      ))}
    </div>
  );
}
