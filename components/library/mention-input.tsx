"use client";
import { useState } from "react";

export default function MentionInput() {
  const [s, setS] = useState("Hello @");
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <textarea
        className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500"
        aria-label="Comment"
        placeholder="Mention someone with @"
        value={s}
        onChange={(e) => setS(e.target.value)}
      />
      {s.match(/@\w*$/) && (
        <div className="flex items-center gap-2 mt-2">
          {["Lena", "Ari", "Studio"]
            .filter((x) =>
              x.toLowerCase().startsWith(s.split("@").at(-1)!.toLowerCase()),
            )
            .map((x) => (
              <button
                type="button"
                key={x}
                className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
                onClick={() => setS(s.replace(/@\w*$/, "@" + x + " "))}
              >
                {x}
              </button>
            ))}
        </div>
      )}
    </div>
  );
}
