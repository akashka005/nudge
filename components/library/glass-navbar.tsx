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
export default function GlassNavbar() {
  const [n, setN] = useState(0);
  const tabs = ["Home", "Work", "About"];
  const id = useId();
  return (
    <div className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm overflow-y-auto!">
      <nav className="rounded-2xl border border-white/40 bg-white/20 p-4 text-white shadow-lg backdrop-blur-md sticky top-1 z-10 mx-auto -mb-14 flex w-fit rounded-full! p-1!">
        {tabs.map((t, i) => (
          <button
            type="button"
            key={t}
            aria-current={n === i ? "page" : undefined}
            className="relative isolate rounded-full px-3 py-2 text-xs"
            onClick={() => {
              setN(i);
              document
                .getElementById(id + i)
                ?.scrollIntoView({ block: "nearest" });
            }}
          >
            {i === n && (
              <motion.span
                layoutId={id}
                className="absolute inset-0 -z-10 rounded-full bg-orange-500"
              />
            )}
            {t}
          </button>
        ))}
      </nav>
      {tabs.map((t, i) => (
        <section key={t} id={id + i} className="relative h-52">
          <Art index={i} className="size-full" />
          <strong className="absolute bottom-4 left-5 text-2xl text-white">
            {t}
          </strong>
        </section>
      ))}
    </div>
  );
}
