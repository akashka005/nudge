"use client";
import { useState } from "react";

export default function FeatureComparison() {
  const [open, setOpen] = useState(false);

  return (
    <section className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <button
        type="button"
        className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
        onClick={() => setOpen(!open)}
      >
        Compare {open ? "Teams" : "Starter"} ⇄
      </button>
      {["Storage", "Members", "Analytics"].map((x, i) => (
        <div className="flex items-center justify-between gap-2" key={x}>
          {x}
          <b>
            {
              (open
                ? ["1 TB", "Unlimited", "Advanced"]
                : ["5 GB", "1", "Basic"])[i]
            }
          </b>
        </div>
      ))}
    </section>
  );
}
