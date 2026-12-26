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
export default function CommentThread() {
  const [s, setS] = useState("");
  const [list, setList] = useState(["Reviewing now."]);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2 max-h-48 overflow-auto">
      <div className="flex items-center gap-2">
        <Portrait />
        Mira · Can we ship?
      </div>
      <div className="flex flex-col gap-2 border-l border-zinc-200 pl-3">
        {list.map((x, i) => (
          <p key={i}>You · {x}</p>
        ))}
        <input
          className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500"
          aria-label="Reply"
          placeholder="Reply + Enter"
          value={s}
          onChange={(e) => setS(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && s.trim()) {
              setList([...list, s]);
              setS("");
            }
          }}
        />
      </div>
    </div>
  );
}
