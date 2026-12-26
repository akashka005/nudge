"use client";
import { useState, useId, useRef } from "react";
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
export default function StoryViewer() {
  const [n, setN] = useState(0);
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className="rounded-full border-2 border-orange-500 p-1"
        onClick={() => ref.current?.showModal()}
      >
        <Art className="size-20 rounded-full" />
      </button>
      <dialog
        className="relative m-auto h-[88dvh] w-[min(95vw,480px)] bg-black"
        ref={ref}
      >
        <Art className="size-full" index={n} />
        <button
          type="button"
          className="absolute top-3 right-4 text-white"
          onClick={() => ref.current?.close()}
        >
          Close
        </button>
        <button
          type="button"
          className="absolute inset-x-3 bottom-5 rounded-xl bg-black/50 p-4 text-white"
          onClick={() => (n === 3 ? ref.current?.close() : setN(n + 1))}
        >
          Story {n + 1}/4 →
        </button>
      </dialog>
    </>
  );
}
