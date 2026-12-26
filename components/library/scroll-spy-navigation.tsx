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
export default function ScrollSpyNavigation() {
  const [n, setN] = useState(0);
  const tabs = ["Overview", "Process", "Launch"];
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex gap-3">
      <nav className="flex flex-col gap-2">
        {tabs.map((t, i) => (
          <button
            type="button"
            className="py-1 text-left text-zinc-400 aria-current:text-orange-600"
            aria-current={i === n ? "location" : undefined}
            key={t}
            onClick={() =>
              ref.current?.scrollTo({ top: 140 * i, behavior: "smooth" })
            }
          >
            {t}
          </button>
        ))}
      </nav>
      <div
        ref={ref}
        className="h-[140px] flex-1 snap-y overflow-auto"
        onScroll={(e) => setN(Math.round(e.currentTarget.scrollTop / 140))}
      >
        {tabs.map((t, i) => (
          <div key={t} className="h-[140px] snap-start">
            <Art index={i} className="h-28 w-full rounded-lg" />
            {t}
          </div>
        ))}
      </div>
    </div>
  );
}
