"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Volume2, VolumeX } from "lucide-react";

export default function VolumeSlider({
  onChange,
}: {
  onChange?: (level: number) => void;
}) {
  const [level, setLevel] = useState(62);
  return (
    <div className="relative flex w-[78%] max-w-[240px] items-center gap-3 rounded-[22px] bg-neutral-900 px-4 py-5 text-white shadow-xl">
      {level ? <Volume2 size={20} /> : <VolumeX size={20} />}
      <div className="relative flex h-10 flex-1 items-center gap-[3px] focus-within:outline-2">
        {Array.from({ length: 24 }, (_, i) => (
          <motion.span
            key={i}
            initial={false}
            animate={{
              height: Math.abs(i - level * 0.23) < 1.1 ? 36 : 21,
              backgroundColor: i < level * 0.24 ? "#cbff56" : "#515151",
            }}
            transition={{ type: "spring", stiffness: 440, damping: 17 }}
            className="flex-1 rounded-full"
          />
        ))}
        <input
          type="range"
          aria-label="Volume"
          min="0"
          max="100"
          value={level}
          onChange={(e) => {
            setLevel(e.target.valueAsNumber);
            onChange?.(e.target.valueAsNumber);
          }}
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>
      <output className="w-6 text-center font-mono text-xs">{level}</output>
    </div>
  );
}
