"use client";
import { useState, useEffect } from "react";

export default function StatisticsSection() {
  const [score, setScore] = useState(0);
  useEffect(() => {
    const t = setInterval(
      () =>
        setScore((v) => {
          if (v >= 99) {
            clearInterval(t);
            return 100;
          }
          return v + 1;
        }),
      17,
    );
    return () => clearInterval(t);
  }, []);
  return (
    <div className="relative w-[90%] max-w-[270px] text-sm text-zinc-900 flex items-center justify-between gap-2">
      {["Cities", "Members", "Projects"].map((x, i) => (
        <div key={x}>
          <b className="block text-2xl">
            {Math.round(([24, 892, 406][i] * score) / 100)}
          </b>
          {x}
        </div>
      ))}
    </div>
  );
}
