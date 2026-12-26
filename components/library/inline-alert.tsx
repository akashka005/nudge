"use client";
import { useState } from "react";
import { Info as IInfo } from "lucide-react";

export default function InlineAlert() {
  const [open, setOpen] = useState(false);

  return open ? (
    <button
      type="button"
      className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
      onClick={() => setOpen(false)}
    >
      Show notice
    </button>
  ) : (
    <div
      role="alert"
      className="flex items-center justify-between gap-2 rounded-xl border border-orange-200 bg-orange-50 p-3 text-xs text-orange-900"
    >
      <IInfo size={16} /> Your trial ends in 3 days.
      <button type="button" aria-label="Dismiss" onClick={() => setOpen(true)}>
        ×
      </button>
    </div>
  );
}
