"use client";
import { useState } from "react";

export default function AdvancedDataTable() {
  const [n, setN] = useState(0);
  const [s, setS] = useState("");
  const [open, setOpen] = useState(false);
  const data = [
    ["Studio", 42],
    ["Atlas", 15],
    ["Onyx", 30],
    ["Nova", 23],
    ["Sage", 65],
    ["Pixel", 4],
  ] as const;
  const filtered = data
    .filter(([k]) => k.toLowerCase().includes(s.toLowerCase()))
    .sort((a, b) => (a[1] - b[1]) * (open ? -1 : 1));
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <input
          placeholder="Filter…"
          className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500"
          aria-label="Filter names"
          value={s}
          onChange={(e) => {
            setS(e.target.value);
            setN(0);
          }}
        />
        <button
          type="button"
          className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200 shrink-0"
          onClick={() => setOpen(!open)}
        >
          Qty {open ? "↓" : "↑"}
        </button>
      </div>
      <table>
        <tbody>
          {filtered.slice(n, n + 3).map(([k, v]) => (
            <tr key={k}>
              <td>{k}</td>
              <td className="text-right">{v}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex items-center justify-between gap-2">
        <button type="button" disabled={!n} onClick={() => setN(n - 3)}>
          ← Prev
        </button>
        {filtered.length} rows
        <button
          type="button"
          disabled={n + 3 >= filtered.length}
          onClick={() => setN(n + 3)}
        >
          Next →
        </button>
      </div>
    </div>
  );
}
