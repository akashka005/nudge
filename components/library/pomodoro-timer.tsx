"use client";
import { useState, useEffect } from "react";

export default function PomodoroTimer({
  minutes = 25,
}: { minutes?: number } = {}) {
  const [open, setOpen] = useState(false);
  const [n, setN] = useState(minutes * 60);
  useEffect(() => {
    if (!open || !n) return;
    const t = setTimeout(() => setN(n - 1), 1000);
    return () => clearTimeout(t);
  }, [open, n]);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] text-center">
      <b className="text-[10px] font-semibold tracking-widest uppercase">
        Focus
      </b>
      <div className="my-3 text-4xl tabular-nums">
        {Math.floor(n / 60)}:{String(n % 60).padStart(2, "0")}
      </div>
      <button
        type="button"
        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
        onClick={() => {
          if (!n) setN(minutes * 60);
          setOpen(!open);
        }}
      >
        {open && n ? "Pause" : "Start"}
      </button>
      <button
        type="button"
        className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200 ml-2"
        onClick={() => {
          setN(minutes * 60);
          setOpen(false);
        }}
      >
        Reset
      </button>
    </div>
  );
}
