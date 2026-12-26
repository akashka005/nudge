"use client";
import { useState } from "react";

export default function ArchitectureCard() {
  const [open, setOpen] = useState(false);

  return (
    <button
      type="button"
      className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] overflow-hidden"
      onClick={() => setOpen(!open)}
    >
      <svg className="mb-3 h-20 w-full bg-[#e9e4df]" viewBox="0 0 256 80">
        <path fill="#a49d90" d="M32 80V30L156 0V80Z" />
        <path fill="#f4f0e5" d="M156 0L234 40V80H156Z" />
        {[0, 1, 2, 3].map((i) => (
          <path
            key={i}
            fill="#483e34"
            transform={"translate(" + i * 28 + " 0)"}
            d="M42 80V50a10 10 0 0 1 20 0V80Z"
          />
        ))}
      </svg>
      <span className="text-[10px] font-semibold tracking-widest uppercase">
        Architecture / 01
      </span>
      <h3 className="font-serif text-xl">The art of simplicity</h3>
      <p className="text-xs font-normal text-zinc-500">
        {open
          ? "Light, shadow and four open arches."
          : "Discover a quieter perspective."}
      </p>
    </button>
  );
}
