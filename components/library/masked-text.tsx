"use client";
import { motion } from "motion/react";

export default function MaskedText() {
  return (
    <motion.span
      className="bg-[radial-gradient(ellipse_at_70%_20%,#ffae73,transparent_45%),radial-gradient(ellipse_at_20%_90%,#3730a3,transparent_55%),linear-gradient(45deg,#c7d2fe,#ec4899)] bg-size-[200%_200%] bg-clip-text text-7xl font-black tracking-tighter text-transparent"
      animate={{ backgroundPosition: ["0% 0%", "100% 100%", "0% 0%"] }}
      transition={{ repeat: Infinity, duration: 5 }}
    >
      Fluid
    </motion.span>
  );
}
