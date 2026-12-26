"use client";
import { useState } from "react";

export default function SmartTextarea() {
  const [s, setS] = useState("");

  return (
    <label className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      Project brief
      <textarea
        rows={2}
        maxLength={500}
        placeholder="Start writing…"
        value={s}
        className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500 mt-2 max-h-28 resize-none"
        onChange={(e) => {
          setS(e.target.value);
          e.target.style.height = "auto";
          e.target.style.height = e.target.scrollHeight + 3 + "px";
        }}
      />
      <span className="text-xs font-normal text-zinc-500">
        {s.length} / 500
      </span>
    </label>
  );
}
