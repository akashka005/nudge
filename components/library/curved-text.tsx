"use client";
import { useId } from "react";
import { motion } from "motion/react";

export default function CurvedText({
  text = "NUDGE • MAKE IT MOVE • NUDGE • MAKE IT MOVE • ",
}: { text?: string } = {}) {
  const id = useId();
  return (
    <motion.svg
      viewBox="0 0 170 170"
      className="size-44"
      animate={{ rotate: 360 }}
      transition={{ repeat: Infinity, duration: 20, ease: "linear" }}
    >
      <defs>
        <path id={id} d="M85 85m-60 0a60 60 0 1 1 120 0a60 60 0 1 1 -120 0" />
      </defs>
      <text fontSize="16" fontWeight="600">
        <textPath href={"#" + id} textLength={376}>
          {text}
        </textPath>
      </text>
      <circle cx="85" cy="85" r="21" fill="#ff591c" />
    </motion.svg>
  );
}
