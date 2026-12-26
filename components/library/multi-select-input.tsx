"use client";
import { useState } from "react";

export default function MultiSelectInput() {
  const [s, setS] = useState("");
  const [list, setList] = useState(["React"]);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <input
        type="search"
        className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500"
        placeholder="Filter skills…"
        aria-label="Filter skills"
        value={s}
        onChange={(e) => setS(e.target.value)}
      />
      <div className="flex flex-wrap gap-1">
        {["React", "Motion", "CSS", "Node", "Figma"]
          .filter((x) => x.toLowerCase().includes(s.toLowerCase()))
          .map((x) => (
            <button
              type="button"
              key={x}
              aria-pressed={list.includes(x)}
              onClick={() =>
                setList(
                  list.includes(x) ? list.filter((v) => v !== x) : [...list, x],
                )
              }
              className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200 aria-pressed:bg-black! aria-pressed:text-white!"
            >
              {x}
            </button>
          ))}
      </div>
      <span className="text-xs font-normal text-zinc-500">
        {list.length} selected
      </span>
    </div>
  );
}
