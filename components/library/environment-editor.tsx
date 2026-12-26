"use client";
import { useState } from "react";

export default function EnvironmentEditor() {
  const [vars, setVars] = useState([
    ["THEME", "light"],
    ["LANG", "en"],
  ]);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2 max-h-48 overflow-auto">
      {vars.map((r, i) => (
        <div className="flex items-center gap-2" key={i}>
          {r.map((v, j) => (
            <input
              aria-label={j ? "Value" : "Variable name"}
              autoComplete="off"
              className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500 min-w-0 px-1!"
              key={j}
              value={v}
              onChange={(e) =>
                setVars(
                  vars.map((row, k) =>
                    k === i
                      ? row.map((x, l) => (j === l ? e.target.value : x))
                      : row,
                  ),
                )
              }
            />
          ))}
          <button
            type="button"
            aria-label="Remove"
            onClick={() => setVars(vars.filter((_, k) => k !== i))}
          >
            ×
          </button>
        </div>
      ))}
      <button
        type="button"
        className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
        onClick={() => setVars([...vars, ["", ""]])}
      >
        + Variable
      </button>
    </div>
  );
}
