"use client";
import { useState } from "react";

export default function ConversationalForm({
  onFinish,
}: { onFinish?: (answers: string[]) => void } = {}) {
  const [n, setN] = useState(0);
  const [s, setS] = useState("");
  const [list, setList] = useState<string[]>([]);
  return (
    <form
      className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (n === 2) {
          setN(0);
          setList([]);
          return;
        }
        const next = [...list, s];
        setList(next);
        if (n === 1) onFinish?.(next);
        setS("");
        setN(n + 1);
      }}
    >
      <label>
        {
          [
            "What's your name?",
            "What are you building?",
            "Thanks, " + list[0] + "!",
          ][n]
        }
        {n < 2 && (
          <input
            required
            className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500 mt-2"
            value={s}
            onChange={(e) => setS(e.target.value)}
          />
        )}
      </label>
      <button
        type="submit"
        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
      >
        {n === 2 ? "Restart" : "Continue →"}
      </button>
    </form>
  );
}
