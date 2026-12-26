"use client";
import { useState } from "react";

export default function PasswordStrengthInput() {
  const [s, setS] = useState("");
  const strength = [
    s.length >= 12,
    /[A-Z]/.test(s) && /[a-z]/.test(s),
    /[0-9]/.test(s),
    /[^a-z0-9]/i.test(s),
  ].filter(Boolean).length;
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <input
        className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500"
        type="password"
        autoComplete="new-password"
        aria-label="New password"
        value={s}
        placeholder="New password"
        onChange={(e) => setS(e.target.value)}
      />
      <div className="flex items-center gap-2 my-3">
        {[1, 2, 3, 4].map((i) => (
          <span
            key={i}
            className="h-1.5 grow rounded-full"
            style={{
              background:
                i <= strength
                  ? ["", "#ed5353", "#ff903d", "#edb922", "#18a576"][strength]
                  : "#eee",
            }}
          />
        ))}
      </div>
      <span className="text-xs font-normal text-zinc-500">
        {strength}/4 · Length, case, numbers, symbols
      </span>
    </div>
  );
}
