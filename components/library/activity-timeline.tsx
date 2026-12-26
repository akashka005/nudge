"use client";
import { useState } from "react";

export default function ActivityTimeline({
  events = [
    ["09:00", "Created project"],
    ["10:20", "Sent invite"],
    ["12:35", "Deployed"],
  ],
}: { events?: string[][] } = {}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <button type="button" onClick={() => setOpen(!open)}>
        Activity {open ? "↓" : "↑"}
      </button>
      {(open ? [...events].reverse() : events).map(([t, v]) => (
        <div
          key={t}
          className="flex items-center justify-between gap-2 border-l-2 border-orange-500 pl-3"
        >
          {v}
          <span className="text-xs font-normal text-zinc-500">{t}</span>
        </div>
      ))}
    </div>
  );
}
