"use client";
import { useState } from "react";

export default function BlockEditor() {
  const [list, setList] = useState(["Design", "Build", "Ship"]);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2 max-h-48 overflow-auto">
      {list.map((x, i) => (
        <div key={i} className="flex items-center gap-2">
          <span>⠿</span>
          <input
            aria-label={"Block " + (i + 1)}
            className="min-w-0 flex-1"
            value={x}
            onChange={(e) =>
              setList(list.map((v, j) => (i === j ? e.target.value : v)))
            }
          />
          <button
            type="button"
            aria-label="Move up"
            disabled={!i}
            onClick={() => {
              const copy = [...list];
              copy.splice(i - 1, 0, ...copy.splice(i, 1));
              setList(copy);
            }}
          >
            ↑
          </button>
          <button
            type="button"
            onClick={() => setList(list.filter((_, j) => j !== i))}
          >
            ×
          </button>
        </div>
      ))}
      <button
        type="button"
        className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
        onClick={() => setList([...list, "New block"])}
      >
        + Block
      </button>
    </div>
  );
}
