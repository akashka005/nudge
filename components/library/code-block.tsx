"use client";
import { useState } from "react";

export default function CodeBlock({
  code = "const nudge = true;",
}: { code?: string } = {}) {
  const [s, setS] = useState("");

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] bg-zinc-950 p-4 text-left text-sm text-zinc-50 shadow-xl">
      <button
        type="button"
        className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200 mb-3"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(code);
            setS("Copied");
          } catch {
            setS("Select code");
          }
        }}
      >
        {s || "Copy"}
      </button>
      <pre className="overflow-auto font-mono text-xs">
        {code
          .split(
            /(\b(?:function|const|let|return|true|false|export|import)\b|\d+|"[^"]*")/g,
          )
          .map((t, i) => (
            <span key={i} style={{ color: i % 2 ? "#fca177" : "#eee" }}>
              {t}
            </span>
          ))}
      </pre>
    </div>
  );
}
