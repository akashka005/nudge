"use client";

import { useState, useEffect } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";

export default function IntervalDial() {
  const [milliseconds, setMilliseconds] = useState(30000);
  const [deadline, setDeadline] = useState<number | null>(null);
  const running = deadline !== null;
  const remaining = Math.ceil(milliseconds / 1000);
  useEffect(() => {
    if (deadline === null) return;
    const timer = setInterval(() => {
      const left = Math.max(0, deadline - Date.now());
      setMilliseconds(left);
      if (!left) setDeadline(null);
    }, 100);
    return () => clearInterval(timer);
  }, [deadline]);

  return (
    <div className="relative grid size-[168px] place-content-center justify-items-center gap-2 rounded-full bg-white text-black shadow-[0_6px_14px_#10244616]">
      <div
        className="pointer-events-none absolute inset-2 rounded-full"
        style={{
          background:
            "repeating-conic-gradient(transparent 0deg 4deg,white 4deg 6deg),conic-gradient(#ff551c " +
            remaining * 12 +
            "deg,#e3e3e4 0)",
          mask: "radial-gradient(closest-side,transparent 84%,black 86%)",
        }}
      />
      <span
        role="timer"
        className="text-[28px] leading-none font-semibold tracking-tighter tabular-nums"
      >
        00:{String(remaining).padStart(2, "0")}
      </span>
      <div className="flex gap-1">
        <button
          type="button"
          aria-label={running ? "Pause" : "Play"}
          className="grid size-9 cursor-pointer place-items-center rounded-full bg-black text-white"
          onClick={() => {
            if (running) {
              setMilliseconds(Math.max(0, deadline - Date.now()));
              setDeadline(null);
            } else {
              const duration = milliseconds || 30000;
              setMilliseconds(duration);
              setDeadline(Date.now() + duration);
            }
          }}
        >
          {running ? (
            <Pause size={14} fill="currentColor" />
          ) : (
            <Play size={14} fill="currentColor" />
          )}
        </button>
        <button
          type="button"
          aria-label="Reset timer"
          className="grid size-9 cursor-pointer place-items-center rounded-full bg-neutral-100"
          onClick={() => {
            setDeadline(null);
            setMilliseconds(30000);
          }}
        >
          <RotateCcw size={16} />
        </button>
      </div>
    </div>
  );
}
