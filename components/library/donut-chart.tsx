"use client";
import { useState } from "react";

export default function DonutChart() {
  const [n, setN] = useState(0);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex items-center justify-between gap-2">
      <div className="grid place-items-center size-28 rounded-full bg-[conic-gradient(#633af1_55%,#ef8852_55%_85%,#ffdb83_85%)]">
        <span className="grid place-items-center size-20 rounded-full bg-white text-xl">
          {[55, 30, 15][n]}%
        </span>
      </div>
      <div className="flex flex-col gap-2">
        {["Direct", "Social", "Other"].map((x, i) => (
          <button
            type="button"
            className="text-left"
            key={x}
            onClick={() => setN(i)}
          >
            <span style={{ color: ["#633af1", "#ef8852", "#ffdb83"][i] }}>
              ●{" "}
            </span>
            {x}
          </button>
        ))}
      </div>
    </div>
  );
}
