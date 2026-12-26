"use client";
import { useState } from "react";
function Portrait({
  name = "Mira",
  index = 0,
}: {
  name?: string;
  index?: number;
}) {
  return (
    <span
      style={{
        background: ["#ffb697", "#c5bffc", "#b4e6ec", "#fada70"][index % 4],
      }}
      className="inline-grid size-10 shrink-0 place-items-center rounded-full border-2 border-white text-sm font-bold text-zinc-900"
    >
      {name[0]}
    </span>
  );
}
export default function HoverCard() {
  const [n, setN] = useState(0);
  const [open, setOpen] = useState(false);

  return (
    <div
      className="relative w-[90%] max-w-[270px] text-sm text-zinc-900 grid place-items-center h-48"
      onPointerLeave={() => setOpen(false)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        type="button"
        className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
        onFocus={() => setOpen(true)}
        onPointerEnter={() => setOpen(true)}
        onClick={() => setOpen(true)}
      >
        @mira
      </button>
      {open && (
        <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] absolute! top-[48%] z-10 p-3!">
          <div className="flex items-center gap-2">
            <Portrait />
            Mira · Design
          </div>
          <button
            type="button"
            className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200 mt-1"
            onClick={() => setN(1 - n)}
          >
            {n ? "Following" : "Follow"}
          </button>
        </div>
      )}
    </div>
  );
}
