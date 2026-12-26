"use client";
import { useState } from "react";

export default function PricingSection() {
  const [n, setN] = useState(0);
  const [open, setOpen] = useState(false);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        Studio{" "}
        <button
          type="button"
          className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
          onClick={() => setOpen(!open)}
        >
          {open ? "Annual · 20% off" : "Monthly"} ⇄
        </button>
      </div>
      <strong className="text-3xl">
        ${open ? 192 : 20}
        <small className="text-xs font-normal text-zinc-500">
          {" "}
          / {open ? "year" : "month"}
        </small>
      </strong>
      <label>
        <input
          className="mr-2"
          type="checkbox"
          checked={!!n}
          onChange={() => setN(1 - n)}
        />
        {n ? "Plan selected" : "Select Studio"}
      </label>
    </div>
  );
}
