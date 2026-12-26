"use client";
import { useState } from "react";

export default function TagInput() {
  const [s, setS] = useState("");
  const [list, setList] = useState(["Design", "Build", "Ship"]);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex max-h-44 flex-wrap gap-2 overflow-auto">
      {list.map((x) => (
        <button
          type="button"
          key={x}
          className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
          onClick={() => {
            setS(x);
            setList(list.filter((y) => x !== y));
          }}
        >
          {x} ×
        </button>
      ))}
      <input
        className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500"
        placeholder="Add a tag + Enter"
        aria-label="Add a tag"
        value={s}
        onChange={(e) => setS(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && s.trim()) {
            setList([...new Set([...list, s.trim()])]);
            setS("");
          }
          if (e.key === "Backspace" && !s) setList(list.slice(0, -1));
        }}
      />
    </div>
  );
}
