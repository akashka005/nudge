"use client";
import { useState } from "react";
function Portrait({
  name = "Mira",
  index = 0,
}: {
  name?: string;
  index?: number;
}) {
  return (
    <span
      style={{
        background: ["#ffb697", "#c5bffc", "#b4e6ec", "#fada70"][index % 4],
      }}
      className="inline-grid size-10 shrink-0 place-items-center rounded-full border-2 border-white text-sm font-bold text-zinc-900"
    >
      {name[0]}
    </span>
  );
}
export default function PresenceIndicator() {
  const [n, setN] = useState(0);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex items-center justify-between gap-2">
      <span className="relative">
        <Portrait />
        <span
          className="absolute right-0 bottom-0 size-3 rounded-full border-2 border-white"
          style={{ background: ["#10bb66", "#f9ac2d", "#aaa"][n] }}
        />
      </span>
      Mira
      <select
        aria-label="Presence"
        value={n}
        onChange={(e) => setN(+e.target.value)}
      >
        {["Online", "Away", "Offline"].map((v, i) => (
          <option key={v} value={i}>
            {v}
          </option>
        ))}
      </select>
    </div>
  );
}
