"use client";
import { useState } from "react";

export default function VirtualizedTable() {
  const [n, setN] = useState(0);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <b>100,000 records</b>
      <div
        className="mt-2 h-36 overflow-y-auto"
        onScroll={(e) => setN(Math.floor(e.currentTarget.scrollTop / 32))}
      >
        <div className="relative" style={{ height: 3200000 }}>
          {Array.from({ length: 7 }, (_, i) => n + i)
            .filter((i) => i < 100000)
            .map((i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-2 absolute h-8 w-full border-b border-zinc-100"
                style={{ top: i * 32 }}
              >
                Row {i + 1}
                <span>{(i * 71) % 987}</span>
              </div>
            ))}
        </div>
      </div>
    </div>
  );
}
