"use client";
import { useState } from "react";

export default function LogViewer({
  logs = [
    "12:07 INFO Ready",
    "12:08 GET / 200",
    "12:09 ERROR timeout",
    "12:10 INFO Retrying",
  ],
}: { logs?: string[] } = {}) {
  const [s, setS] = useState("");

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] bg-zinc-950 p-4 text-left text-sm text-zinc-50 shadow-xl flex flex-col gap-2 font-mono text-xs">
      <input
        className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500"
        placeholder="Filter logs…"
        aria-label="Search logs"
        value={s}
        onChange={(e) => setS(e.target.value)}
      />
      {logs
        .filter((x) => x.toLowerCase().includes(s.toLowerCase()))
        .map((x, i) => (
          <p
            key={i}
            style={{ color: x.includes("ERROR") ? "#fda" : undefined }}
          >
            {x}
          </p>
        ))}
    </div>
  );
}
