"use client";
import { useState } from "react";

export default function FloatingToolbar() {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <div className="flex items-center gap-2 mb-3 h-8">
        {open &&
          ["bold", "italic", "underline"].map((x) => (
            <button
              type="button"
              key={x}
              className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => document.execCommand(x)}
            >
              {x}
            </button>
          ))}
      </div>
      <p
        contentEditable
        suppressContentEditableWarning
        onSelect={() => setOpen(!window.getSelection()?.isCollapsed)}
        onFocus={() => setOpen(true)}
      >
        Select part of this sentence to edit its formatting.
      </p>
    </div>
  );
}
