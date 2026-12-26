"use client";
import { useState } from "react";
import { ChevronDown as IChevronDown } from "lucide-react";

export default function MegaMenu() {
  const [s, setS] = useState("");
  const [open, setOpen] = useState(false);

  return (
    <nav className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <button
        type="button"
        className="flex items-center justify-between gap-2 w-full"
        aria-expanded={!open}
        onClick={() => setOpen(!open)}
      >
        {s || "Products"} <IChevronDown size={17} />
      </button>
      {!open && (
        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-zinc-100 pt-3">
          {[
            "Studio",
            "Library",
            "Analytics",
            "Integrations",
            "Templates",
            "Downloads",
          ].map((t) => (
            <button
              type="button"
              key={t}
              className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
              onClick={() => {
                setS(t);
                setOpen(true);
              }}
            >
              {t}
            </button>
          ))}
        </div>
      )}
    </nav>
  );
}
