"use client";
import { useState } from "react";

export default function AiResponseComparison({
  responses = [
    "Revenue grew 18% this quarter.",
    "Growth reached 18%, led by mobile.",
  ],
}: { responses?: string[] } = {}) {
  const [n, setN] = useState(-1);
  return (
    <div className="relative w-[90%] max-w-[270px] text-sm text-zinc-900 grid grid-cols-2 gap-2">
      {responses.map((x, i) => (
        <button
          type="button"
          key={x}
          className="rounded-xl border border-transparent bg-white p-3 text-left text-xs aria-pressed:border-orange-500"
          onClick={() => setN(i)}
          aria-pressed={i === n}
        >
          <b className="mb-3 block">Model {i ? "B" : "A"}</b>
          {x}
          <span className="mt-3 block">
            {n === i ? "✓ Preferred" : "Choose"}
          </span>
        </button>
      ))}
    </div>
  );
}
