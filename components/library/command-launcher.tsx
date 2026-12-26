"use client";
import { useState, useEffect } from "react";

export default function CommandLauncher({
  actions = {
    "Back to top": () => window.scrollTo(0, 0),
    Print: () => window.print(),
  },
}: { actions?: Record<string, () => void> } = {}) {
  const [s, setS] = useState("");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const run = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", run);
    return () => window.removeEventListener("keydown", run);
  }, []);
  return (
    <div
      className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2"
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <button
        type="button"
        className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
        onClick={() => setOpen(!open)}
      >
        ⌘ Actions · Alt + K
      </button>
      {open &&
        Object.keys(actions).map((x) => (
          <button
            type="button"
            key={x}
            onClick={() => {
              actions[x]();
              setOpen(false);
              setS(x);
            }}
          >
            {x}
          </button>
        ))}
      {s}
    </div>
  );
}
