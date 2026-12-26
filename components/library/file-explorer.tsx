"use client";
import { useState } from "react";

export default function FileExplorer() {
  const [s, setS] = useState("");
  const [list, setList] = useState(["main.ts", "styles.css"]);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2 max-h-48 overflow-auto">
      <div className="flex items-center justify-between gap-2">
        {s || "Workspace"}
        <button
          type="button"
          className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
          onClick={() => setList([...list, "File " + (list.length + 1)])}
        >
          + File
        </button>
      </div>
      <details open>
        <summary>src</summary>
        <div className="flex flex-col gap-2 mt-2 pl-4">
          <details>
            <summary>app</summary>
            <button type="button" onClick={() => setS("page.tsx")}>
              page.tsx
            </button>
          </details>
          {list.map((x) => (
            <button
              type="button"
              className="text-left"
              key={x}
              onClick={() => setS(x)}
            >
              ↳ {x}
            </button>
          ))}
        </div>
      </details>
    </div>
  );
}
