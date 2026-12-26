"use client";
import { useState } from "react";
import { ChevronDown as IChevronDown } from "lucide-react";

export default function SplitButton({
  onAction,
}: { onAction?: (action: string) => void } = {}) {
  const [n, setN] = useState(0);
  const [s, setS] = useState("");
  const [open, setOpen] = useState(false);
  const options = ["Publish", "Save draft"];
  return (
    <div
      className="relative flex"
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <button
        type="button"
        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500 rounded-r-none!"
        onClick={() => {
          onAction?.(options[n]);
          setS("Done");
        }}
      >
        {s || options[n]}
      </button>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label="More actions"
        aria-expanded={open}
        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500 rounded-l-none! border-l border-white/30 px-3!"
      >
        <IChevronDown size={15} />
      </button>
      {open && (
        <div className="absolute top-full z-10 mt-1 w-full rounded-xl border border-black/5 bg-white p-1 text-left text-xs text-black shadow-lg">
          {options.map((o, i) => (
            <button
              type="button"
              key={o}
              className="block w-full rounded-lg px-2 py-1 text-left hover:bg-zinc-100"
              onClick={() => {
                setN(i);
                setOpen(false);
                setS("");
              }}
            >
              {o}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
