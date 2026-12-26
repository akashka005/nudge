"use client";
import { useId, useRef } from "react";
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
export default function ImageLightbox() {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className="relative w-[90%] max-w-[270px] text-sm text-zinc-900"
        aria-label="Enlarge image"
        onClick={() => ref.current?.showModal()}
      >
        <Art className="h-40 w-full rounded-xl" />
      </button>
      <dialog
        className="m-auto h-[90dvh] w-[94vw] max-w-none! bg-black"
        ref={ref}
        onClick={() => ref.current?.close()}
      >
        <Art className="size-full" />
        <button
          type="button"
          className="inline-grid size-9 shrink-0 place-items-center rounded-full bg-zinc-100 text-zinc-900 hover:bg-zinc-200 absolute top-4 right-4"
          aria-label="Close"
        >
          ×
        </button>
      </dialog>
    </>
  );
}
