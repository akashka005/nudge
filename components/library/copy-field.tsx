"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";

export default function CopyField({
  value = "npm install motion",
}: {
  value?: string;
}) {
  const [status, setStatus] = useState("Copy command");
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setStatus("Copied");
    } catch {
      setStatus("Select the text to copy");
    }
    setTimeout(() => setStatus("Copy command"), 2000);
  }
  return (
    <div className="relative flex items-center gap-3 rounded-xl border border-black/10 bg-white py-1 pr-1 pl-4 text-neutral-900 shadow-xs">
      <code className="text-[13px] select-all">{value}</code>
      <button
        type="button"
        aria-label="Copy command"
        onClick={copy}
        className="grid size-10 cursor-pointer place-items-center rounded-lg hover:bg-neutral-100"
      >
        {status === "Copied" ? <Check size={17} /> : <Copy size={17} />}
      </button>
      <span
        role="status"
        className="absolute inset-x-0 top-full mt-2 text-center text-xs"
      >
        {status === "Copy command" ? "" : status}
      </span>
    </div>
  );
}
