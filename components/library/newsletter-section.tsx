"use client";
import { useState } from "react";

export default function NewsletterSection({
  subscribe,
}: { subscribe?: (email: string) => Promise<void> } = {}) {
  const [n, setN] = useState(0);
  const [s, setS] = useState("");
  const [open, setOpen] = useState(false);

  return (
    <form
      className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await subscribe?.(s);
          setOpen(true);
        } catch {
          setN(1);
        }
      }}
    >
      <h2 className="text-xl font-semibold leading-tight tracking-tight">
        Studio letters
      </h2>
      <input
        type="email"
        required
        className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500"
        placeholder="you@example.com"
        aria-label="Email address"
        value={s}
        onChange={(e) => {
          setS(e.target.value);
          setOpen(false);
        }}
      />
      <button
        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
        type="submit"
      >
        {open
          ? subscribe
            ? "Subscribed"
            : "Preview complete"
          : n
            ? "Retry"
            : "Subscribe"}
      </button>
    </form>
  );
}
