"use client";
import { useState } from "react";

export default function Calendar() {
  const [active, setActive] = useState(0);
  const ms = 86400000;
  function go(step: number) {
    setN(
      active
        ? n + step * (active === 1 ? 7 : 1)
        : Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + step, 1) / ms,
    );
  }
  const [n, setN] = useState(20600);
  const date = new Date(n * ms),
    first = n - date.getUTCDate() + 1,
    days = new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
    ).getUTCDate();
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] max-h-52 overflow-auto p-2!">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={() => go(-1)}>
          ←
        </button>
        {date.toLocaleDateString("en-US", {
          month: "short",
          year: "numeric",
          timeZone: "UTC",
        })}
        <select
          aria-label="View"
          value={active}
          onChange={(e) => setActive(+e.target.value)}
        >
          {["Month", "Week", "Day"].map((x, i) => (
            <option key={x} value={i}>
              {x}
            </option>
          ))}
        </select>
        <button type="button" onClick={() => go(1)}>
          →
        </button>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-y-1 text-xs">
        {Array.from(
          { length: active ? (active === 1 ? 7 : 1) : days },
          (_, i) => {
            const v = active ? n + i : first + i;
            return (
              <button
                type="button"
                key={v}
                aria-pressed={n === v}
                className="rounded py-0.5 aria-pressed:bg-orange-200"
                style={{
                  gridColumnStart:
                    !active && !i
                      ? new Date(v * ms).getUTCDay() + 1
                      : undefined,
                }}
                onClick={() => setN(v)}
              >
                {new Date(v * ms).getUTCDate()}
              </button>
            );
          },
        )}
      </div>
      {active === 2 && (
        <input
          aria-label="Day note"
          className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500 mt-3"
          placeholder="Day note…"
          key={n}
        />
      )}
    </div>
  );
}
