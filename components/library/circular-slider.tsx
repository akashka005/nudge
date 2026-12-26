"use client";
import { useState } from "react";

export default function CircularSlider() {
  const [score, setScore] = useState(62);
  function move(e: React.PointerEvent) {
    const r = e.currentTarget.getBoundingClientRect();
    setScore(
      Math.round(
        ((Math.atan2(
          e.clientX - r.left - r.width / 2,
          r.top + r.height / 2 - e.clientY,
        ) *
          50) /
          Math.PI +
          100) %
          100,
      ),
    );
  }
  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Level"
      aria-valuenow={score}
      onKeyDown={(e) => {
        if (e.key.startsWith("Arrow")) {
          e.preventDefault();
          setScore(
            Math.min(
              100,
              Math.max(
                0,
                score + (["ArrowUp", "ArrowRight"].includes(e.key) ? 1 : -1),
              ),
            ),
          );
        }
      }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={(e) => {
        if (e.buttons) move(e);
      }}
      className="grid place-items-center size-36 cursor-grab touch-none rounded-full shadow-xl"
      style={{ background: "conic-gradient(#ff5118 " + score + "%,#ddd 0)" }}
    >
      <span className="grid place-items-center size-30 rounded-full bg-white text-2xl font-bold text-black select-none">
        {score}%
      </span>
    </div>
  );
}
