"use client";
import { useState } from "react";

export default function AiWorkspace({
  reply = (q) =>
    q.toLowerCase().includes("revenue")
      ? "Revenue rose 18%."
      : "Mobile usage leads and retention held steady.",
}: { reply?: (text: string) => string } = {}) {
  const [s, setS] = useState("");
  const sources = ["Revenue rose 18%.", "Mobile leads. Retention held steady."];
  const [answer, setAnswer] = useState(
    "I found three key insights in your document.",
  );
  return (
    <form
      className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2 max-h-52 overflow-auto"
      onSubmit={(e) => {
        e.preventDefault();
        setAnswer(reply(s));
        setS("");
      }}
    >
      <b>AI Workspace · Demo</b>
      <p>{answer}</p>
      <div className="flex items-center gap-2">
        {["Source 01", "Source 02"].map((x, i) => (
          <button
            type="button"
            key={x}
            className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
            onClick={() => setAnswer(sources[i])}
          >
            {x}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input
          className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500"
          aria-label="Prompt"
          placeholder="Ask anything…"
          value={s}
          onChange={(e) => setS(e.target.value)}
        />
        <button
          type="submit"
          className="inline-grid size-9 shrink-0 place-items-center rounded-full bg-zinc-100 text-zinc-900 hover:bg-zinc-200"
        >
          ↑
        </button>
      </div>
    </form>
  );
}
