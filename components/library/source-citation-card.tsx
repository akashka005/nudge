"use client";
import { useState } from "react";

export default function SourceCitationCard({
  title = "Traffic report · p. 4",
  quote = "Mobile accounted for 68% of visits.",
}: { title?: string; quote?: string } = {}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <p>
        Most sessions came from mobile.{" "}
        <button
          type="button"
          className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
        >
          [1]
        </button>
      </p>
      {open && (
        <blockquote className="border-l-2 border-orange-500 p-2">
          <b>{title}</b>
          <p className="text-xs font-normal text-zinc-500">{quote}</p>
        </blockquote>
      )}
    </div>
  );
}
