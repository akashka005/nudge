"use client";
import { useState } from "react";

export default function Treemap() {
  const [s, setS] = useState("");
  const [open, setOpen] = useState(false);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <button
        type="button"
        className="text-xs font-normal text-zinc-500"
        onClick={() => setOpen(false)}
      >
        All sales / {open ? "EU" : "Regions"}
      </button>
      <div className="mt-2 grid h-32 grid-cols-5 grid-rows-2 gap-1">
        {(open ? ["France", "Spain", "Other"] : ["EU", "Asia", "US"]).map(
          (x, i) => (
            <button
              type="button"
              key={x}
              onClick={() => {
                if (!open && !i) setOpen(true);
                setS(x);
              }}
              style={{ background: ["#c1c2ff", "#fdac86", "#f9dd87"][i] }}
              className="col-span-2 rounded-lg first:col-span-3 first:row-span-2"
            >
              {x} {[60, 20, 20][i]}%
            </button>
          ),
        )}
      </div>
      {s}
    </div>
  );
}
