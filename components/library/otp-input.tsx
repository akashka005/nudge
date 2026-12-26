"use client";
import { useState } from "react";

export default function OtpInput({
  onComplete,
}: { onComplete?: (code: string) => void } = {}) {
  const [s, setS] = useState("");

  return (
    <label className="relative w-[90%] max-w-[270px] text-sm text-zinc-900 block text-center">
      Verification code
      <span className="relative mt-3 flex justify-center gap-1">
        {Array.from({ length: 6 }, (_, i) => (
          <span
            key={i}
            className="grid place-items-center h-12 w-9 rounded-xl border bg-white font-mono text-xl"
            style={{ borderColor: s.length === i ? "#ff591f" : "#ddd" }}
          >
            {s[i]}
          </span>
        ))}
        <input
          autoComplete="one-time-code"
          inputMode="numeric"
          aria-label="6 digit code"
          className="absolute inset-0 size-full opacity-0"
          value={s}
          onChange={(e) => {
            const code = e.target.value.replace(/[^0-9]/g, "").slice(0, 6);
            setS(code);
            if (code.length === 6) onComplete?.(code);
          }}
        />
      </span>
    </label>
  );
}
