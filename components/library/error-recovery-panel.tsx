"use client";
import { useState } from "react";

export default function ErrorRecoveryPanel({
  retry = () => new Promise((r) => setTimeout(r, 600)),
}: { retry?: () => Promise<unknown> } = {}) {
  const [n, setN] = useState(0);
  const [open, setOpen] = useState(false);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      {n ? (
        "✓ Reconnected"
      ) : (
        <>
          <b>Connection interrupted</b>
          <details className="text-xs font-normal text-zinc-500">
            <summary>See details</summary>Request timed out after 30s.
          </details>
        </>
      )}
      <button
        type="button"
        className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
        onClick={async () => {
          if (n) {
            setN(0);
            return;
          }
          setOpen(true);
          try {
            await retry();
            setN(1);
          } catch {
            setN(0);
          } finally {
            setOpen(false);
          }
        }}
        disabled={open}
      >
        {n ? "Reset" : open ? "Retrying…" : "Try again"}
      </button>
    </div>
  );
}
