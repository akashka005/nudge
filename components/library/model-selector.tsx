"use client";
import { useState } from "react";

export default function ModelSelector({
  models = ["Auto", "Swift mini", "Atlas Pro"],
  onChange,
}: { models?: string[]; onChange?: (x: string) => void } = {}) {
  const [n, setN] = useState(0);
  const [s, setS] = useState("");

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <input
        placeholder="Find a model…"
        className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500"
        aria-label="Find a model"
        value={s}
        onChange={(e) => setS(e.target.value)}
      />
      {models.map(
        (x, i) =>
          x.toLowerCase().includes(s.toLowerCase()) && (
            <button
              type="button"
              key={x}
              className="flex items-center justify-between gap-2 rounded-lg px-2 py-1 aria-pressed:bg-orange-100"
              aria-pressed={i === n}
              onClick={() => {
                setN(i);
                onChange?.(x);
              }}
            >
              {x}
              {i === n && "✓"}
            </button>
          ),
      )}
    </div>
  );
}
