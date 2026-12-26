"use client";
import { useState } from "react";

export default function TokenUsageMeter({
  base = 680,
  limit = 1024,
}: { base?: number; limit?: number } = {}) {
  const [s, setS] = useState("");
  const used = base + Math.ceil(s.length / 4);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        Context{" "}
        <output>
          {used} / {limit} tokens
        </output>
      </div>
      <progress className="w-full accent-orange-500" max={limit} value={used} />
      <textarea
        className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500"
        aria-label="Token estimate"
        placeholder="Type for an estimate…"
        value={s}
        onChange={(e) => setS(e.target.value)}
      />
      <small>Estimated · {Math.max(0, limit - used)} remaining</small>
    </div>
  );
}
