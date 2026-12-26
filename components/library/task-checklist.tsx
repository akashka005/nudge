"use client";
import { useState } from "react";

export default function TaskChecklist() {
  const [s, setS] = useState("");
  const [list, setList] = useState(["Design", "Build", "Ship"]);

  return (
    <form
      className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2 max-h-48 overflow-auto"
      onSubmit={(e) => {
        e.preventDefault();
        if (s.trim()) setList([...list, s]);
        setS("");
      }}
    >
      {list.map((x, i) => (
        <label
          key={i}
          className="flex items-center gap-2 has-checked:line-through"
        >
          <input type="checkbox" className="accent-orange-500" />
          {x}
        </label>
      ))}
      <input
        aria-label="New task"
        value={s}
        onChange={(e) => setS(e.target.value)}
        className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500"
        placeholder="Add task + Enter"
      />
    </form>
  );
}
