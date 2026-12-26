"use client";
import { useState, useId } from "react";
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
function Portrait({
  name = "Mira",
  index = 0,
}: {
  name?: string;
  index?: number;
}) {
  return (
    <span
      style={{
        background: ["#ffb697", "#c5bffc", "#b4e6ec", "#fada70"][index % 4],
      }}
      className="inline-grid size-10 shrink-0 place-items-center rounded-full border-2 border-white text-sm font-bold text-zinc-900"
    >
      {name[0]}
    </span>
  );
}
export default function SocialFeedCard() {
  const [n, setN] = useState(0);
  const [open, setOpen] = useState(false);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Portrait />
        Mira · 2h
      </div>
      <span>Sunset studies.</span>
      <Art className="h-16 w-full rounded-xl" />
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-pressed={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "♥ 25" : "♡ 24"}
        </button>
        <button type="button" onClick={() => setN(1 - n)}>
          {n ? "Saved ✓" : "Save"}
        </button>
      </div>
    </div>
  );
}
