"use client";
import { useState } from "react";

export default function EmojiPicker({
  onPick,
}: { onPick?: (emoji: string) => void } = {}) {
  const [s, setS] = useState("");
  const [active, setActive] = useState("✨");
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <input
        className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500"
        placeholder="Search emoji"
        aria-label="Search emoji"
        value={s}
        onChange={(e) => setS(e.target.value)}
      />
      <div className="mt-2 grid grid-cols-5 gap-2 text-xl">
        {Object.entries({
          heart: "❤️",
          smile: "😊",
          rocket: "🚀",
          sparkle: "✨",
          fire: "🔥",
          clap: "👏",
          wave: "👋",
          star: "⭐",
          sun: "🌞",
          cool: "😎",
        })
          .filter(([k]) => k.includes(s.toLowerCase()))
          .map(([k, v]) => (
            <button
              type="button"
              key={k}
              aria-label={k}
              onClick={() => {
                setActive(v);
                onPick?.(v);
              }}
            >
              {v}
            </button>
          ))}
      </div>
      <p className="mt-2">Selected {active}</p>
    </div>
  );
}
