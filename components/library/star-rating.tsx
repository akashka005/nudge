"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Star } from "lucide-react";

export default function StarRating({
  onChange,
}: {
  onChange?: (score: number) => void;
}) {
  const [score, setScore] = useState(3);
  const [preview, setPreview] = useState(0);
  return (
    <div
      role="group"
      aria-label="Rating"
      onPointerLeave={() => setPreview(0)}
      className="flex rounded-full bg-white px-3 py-2 shadow-[0_7px_20px_#985d1b22]"
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <motion.button
          type="button"
          key={i}
          aria-label={i + " stars"}
          aria-pressed={score === i}
          onPointerEnter={() => setPreview(i)}
          onClick={() => {
            setScore(i);
            onChange?.(i);
          }}
          whileTap={{ scale: 0.78 }}
          animate={{
            scale: i === preview ? 1.18 : 1,
            rotate: i === preview ? 12 : 0,
          }}
          transition={{ type: "spring", stiffness: 440, damping: 16 }}
          className="grid size-11 cursor-pointer place-items-center"
        >
          <Star
            size={30}
            strokeWidth={1.5}
            fill={i <= (preview || score) ? "#ffad17" : "#e5e5e5"}
            stroke="none"
          />
        </motion.button>
      ))}
    </div>
  );
}
