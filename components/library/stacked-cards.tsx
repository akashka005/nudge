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
export default function StackedCards() {
  const [n, setN] = useState(0);

  return (
    <div className="relative h-36 w-52">
      {[2, 1, 0].map((i) => (
        <motion.button
          type="button"
          key={(i + n) % 3}
          style={{ zIndex: 3 - i, touchAction: "pan-y" }}
          animate={{ y: -i * 9, rotate: i * 5, scale: 1 - i * 0.04, x: 0 }}
          drag={i === 0 ? "x" : false}
          dragSnapToOrigin
          onDragEnd={(_, info) => {
            if (Math.abs(info.offset.x) > 40) setN(n + 1);
          }}
          onClick={() => setN(n + 1)}
          className="absolute inset-0 rounded-xl bg-white p-1 shadow-lg"
        >
          <Art index={(i + n) % 3} className="size-full rounded-lg" />
        </motion.button>
      ))}
    </div>
  );
}
