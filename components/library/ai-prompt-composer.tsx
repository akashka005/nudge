"use client";
import { useState } from "react";

export default function AiPromptComposer({
  onSend,
}: { onSend?: (text: string, file?: File) => void } = {}) {
  const [s, setS] = useState("");
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File>();
  return (
    <form
      className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSend?.(s, file);
        setOpen(true);
      }}
    >
      <textarea
        className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500"
        placeholder="Ask anything…"
        aria-label="Prompt"
        value={s}
        onChange={(e) => {
          setS(e.target.value);
          setOpen(false);
        }}
      />
      <div className="flex items-center justify-between gap-2">
        <label className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200 max-w-32 cursor-pointer truncate">
          {file?.name || "+ Attach"}
          <input
            type="file"
            accept="image/*,.pdf,.txt"
            className="sr-only"
            onChange={(e) => setFile(e.target.files?.[0])}
          />
        </label>
        <button
          type="submit"
          disabled={!s && !file}
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
        >
          {open ? "Ready ✓" : "Send ↑"}
        </button>
      </div>
    </form>
  );
}
