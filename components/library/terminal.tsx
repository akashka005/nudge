"use client";
import { useState } from "react";

export default function Terminal() {
  const [s, setS] = useState("");
  const [list, setList] = useState(["Nudge shell · Type help"]);
  return (
    <form
      className="relative w-[90%] max-w-[270px] rounded-[20px] bg-zinc-950 p-4 text-left text-sm text-zinc-50 shadow-xl font-mono text-xs"
      onSubmit={(e) => {
        e.preventDefault();
        setList(
          s === "clear"
            ? []
            : [
                ...list,
                "$ " + s,
                s === "help"
                  ? "help · pwd · clear"
                  : s === "pwd"
                    ? "/studio/nudge"
                    : "Unknown command",
              ].slice(-6),
        );
        setS("");
      }}
    >
      <div className="max-h-28 overflow-auto">
        {list.map((x, i) => (
          <div key={i}>{x}</div>
        ))}
      </div>
      <label className="flex items-center gap-2 text-green-300">
        ${" "}
        <input
          className="min-w-0 flex-1"
          value={s}
          onChange={(e) => setS(e.target.value)}
          aria-label="Demo command"
        />
      </label>
    </form>
  );
}
