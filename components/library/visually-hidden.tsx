"use client";
import { useState } from "react";
import { Heart as IHeart } from "lucide-react";

export default function VisuallyHidden({
  children,
}: { children?: React.ReactNode } = {}) {
  const [open, setOpen] = useState(false);

  return children != null ? (
    <span className="sr-only">{children}</span>
  ) : (
    <button
      type="button"
      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
      onClick={() => setOpen(!open)}
      aria-pressed={open}
    >
      <IHeart aria-hidden="true" fill={open ? "white" : "none"} />
      <span className="sr-only">
        {open ? "Remove favorite" : "Add favorite"}
      </span>
    </button>
  );
}
