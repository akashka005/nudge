"use client";
import { useState } from "react";

export default function ReviewSummary() {
  const [n, setN] = useState(0);
  const values = [74, 16, 6, 3, 1];
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <b>
        {n
          ? values[5 - n] + " reviews · " + n + " stars"
          : "4.6 ★ · 100 reviews"}
      </b>
      {values.map((v, i) => (
        <button
          type="button"
          key={i}
          className="flex items-center justify-between gap-2"
          onClick={() => setN(n === 5 - i ? 0 : 5 - i)}
        >
          {5 - i}★ <progress value={v} max={100} className="accent-amber-400" />
          {v}
        </button>
      ))}
    </div>
  );
}
