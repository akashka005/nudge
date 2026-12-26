"use client";
import { useState } from "react";

export default function DateRangePicker({
  onChange,
}: { onChange?: (range: [Date, Date]) => void } = {}) {
  const [n, setN] = useState(0);
  const month = new Date(Date.UTC(2026, n, 1)),
    days = new Date(Date.UTC(2026, n + 1, 0)).getUTCDate();
  const [start, setStart] = useState(0),
    [end, setEnd] = useState(0);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] max-h-52 overflow-auto p-2!">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          aria-label="Previous month"
          onClick={() => setN(n - 1)}
        >
          ←
        </button>
        {month.toLocaleString("en", {
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        })}
        <button
          type="button"
          aria-label="Next month"
          onClick={() => setN(n + 1)}
        >
          →
        </button>
      </div>
      <div className="mt-1 grid grid-cols-7 text-center text-[11px]">
        {Array.from("SMTWTFS", (x, i) => (
          <b key={i}>{x}</b>
        ))}
        {Array.from({ length: days }, (_, i) => {
          const date = +month + i * 86400000;
          return (
            <button
              type="button"
              key={date}
              style={{ gridColumnStart: i ? undefined : month.getUTCDay() + 1 }}
              aria-pressed={date >= start && date <= (end || start)}
              className="rounded py-1 hover:bg-zinc-100 aria-pressed:bg-orange-500 aria-pressed:text-white"
              onClick={() => {
                if (!start || end || date < start) {
                  setStart(date);
                  setEnd(0);
                } else {
                  setEnd(date);
                  onChange?.([new Date(start), new Date(date)]);
                }
              }}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}
