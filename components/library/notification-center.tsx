"use client";
import { useState } from "react";
import { X as IX } from "lucide-react";

export default function NotificationCenter() {
  const initial = ["Mira shared a file", "New comment", "Build passed"];
  const [list, setList] = useState(initial);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        Inbox · {list.length}
        <button
          type="button"
          className="text-xs font-normal text-zinc-500"
          onClick={() => setList(list.length ? [] : initial)}
        >
          {list.length ? "Clear all" : "Restore"}
        </button>
      </div>
      {list.map((x) => (
        <button
          type="button"
          className="flex items-center justify-between gap-2 rounded-lg bg-zinc-50 p-2 text-xs"
          key={x}
          onClick={() => setList(list.filter((y) => y !== x))}
        >
          {x}
          <IX size={14} />
        </button>
      ))}
    </div>
  );
}
