"use client";
import { useState } from "react";

export default function CheckoutStepper() {
  const [n, setN] = useState(0);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <progress value={n + 1} max={3} className="w-full accent-orange-600" />
      <b>{["Delivery", "Payment", "Review"][n]}</b>
      <p>{["Standard · 3 days", "Demo card · 4242", "1 item · $24"][n]}</p>
      <div className="flex items-center justify-between gap-2">
        <button type="button" disabled={!n} onClick={() => setN(n - 1)}>
          Back
        </button>
        <button
          type="button"
          className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
          onClick={() => setN((n + 1) % 3)}
        >
          {n === 2 ? "Restart" : "Continue"}
        </button>
      </div>
    </div>
  );
}
