"use client";
import { useState } from "react";

export default function ContextMenu() {
  const [s, setS] = useState("");
  const [open, setOpen] = useState(false);
  const [point, setPoint] = useState({ x: 50, y: 50 });

  return (
    <div
      className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm grid place-items-center"
      onContextMenu={(e) => {
        e.preventDefault();
        const r = e.currentTarget.getBoundingClientRect();
        setPoint({
          x: Math.min(r.width - 124, e.clientX - r.left),
          y: Math.min(r.height - 100, e.clientY - r.top),
        });
        setOpen(true);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false);
      }}
    >
      <button
        type="button"
        className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
        onClick={() => setOpen(!open)}
      >
        {s || "Right click or tap"}
      </button>
      {open && (
        <div
          className="flex flex-col gap-2 absolute w-28 rounded-lg bg-white p-2 shadow-lg"
          style={{ left: point.x, top: point.y }}
        >
          {["Duplicate", "Archive"].map((x) => (
            <button
              type="button"
              className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
              key={x}
              onClick={() => {
                setS(x + "d");
                setOpen(false);
              }}
            >
              {x}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
