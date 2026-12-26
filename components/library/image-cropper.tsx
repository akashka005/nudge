"use client";
import { useState, useId } from "react";
import { motion } from "motion/react";
function Art({
  index = 0,
  className = "",
}: {
  index?: number;
  className?: string;
}) {
  const id = useId().replace(/:/g, "");
  const [a, b, c, d] = [
    ["#8272d9", "#fac6a8", "#a85851", "#241f42"],
    ["#b1e2f7", "#eaffdd", "#537e7d", "#123f43"],
    ["#eb5c31", "#ffd690", "#c94416", "#682015"],
    ["#35398a", "#f8b7ce", "#444b98", "#121442"],
  ][index % 4];
  return (
    <svg
      aria-label="Landscape study"
      role="img"
      viewBox="0 0 320 200"
      preserveAspectRatio="xMidYMid slice"
      className={className}
    >
      <defs>
        <linearGradient id={id} x1="0" x2=".25" y1="0" y2="1">
          <stop stopColor={a} />
          <stop offset=".75" stopColor={b} />
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill={"url(#" + id + ")"} />
      <circle
        cx={90 + (index % 4) * 44}
        cy={68 - (index % 3) * 14}
        r="30"
        fill="#fff4cc"
      />
      {Array.from({ length: 8 }, (_, i) => (
        <path
          key={i}
          fill={i < 3 ? c : d}
          opacity={0.28 + i * 0.094}
          d={
            "M0 200 " +
            Array.from(
              { length: 81 },
              (_, j) =>
                "L" +
                j * 4 +
                " " +
                Math.round(
                  102 +
                    i * 11 +
                    20 * Math.sin(j * 0.07 + i + index) +
                    6 * Math.sin(j * 0.13 + i * 4) +
                    1.5 * Math.cos(j * 2 + i),
                ),
            ).join(" ") +
            " V200Z"
          }
        />
      ))}
    </svg>
  );
}
export default function ImageCropper({
  onCrop,
}: { onCrop?: (offset: { x: number; y: number }, zoom: number) => void } = {}) {
  const [score, setScore] = useState(62);

  return (
    <div className="relative w-[90%] max-w-[270px] text-sm text-zinc-900 flex flex-col gap-2 items-center">
      <div className="relative size-36 overflow-hidden rounded-xl bg-black">
        <motion.div
          drag
          dragConstraints={{ left: -50, right: 50, top: -40, bottom: 40 }}
          dragElastic={0}
          style={{ scale: 1 + score / 60 }}
          onDragEnd={(_, info) => onCrop?.(info.offset, score)}
          className="absolute inset-0 cursor-grab touch-none"
        >
          <Art className="size-full" />
        </motion.div>
        <span className="absolute inset-0 pointer-events-none border border-white bg-[linear-gradient(#fff8_1px,transparent_1px),linear-gradient(90deg,#fff8_1px,transparent_1px)] bg-size-[33.33%_33.33%]" />
      </div>
      <input
        aria-label="Crop zoom"
        type="range"
        min="45"
        value={score}
        onChange={(e) => setScore(+e.target.value)}
      />
    </div>
  );
}
