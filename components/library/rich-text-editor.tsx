"use client";
import { useState, useRef } from "react";

export default function RichTextEditor() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <div className="flex items-center gap-2">
        {["bold", "italic", "underline"].map((v) => (
          <button
            type="button"
            key={v}
            onMouseDown={(e) => e.preventDefault()}
            className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
            onClick={() => {
              ref.current?.focus();
              document.execCommand(v);
            }}
          >
            {v}
          </button>
        ))}
      </div>
      <div
        ref={ref}
        className="mt-3 h-20 overflow-auto"
        contentEditable
        suppressContentEditableWarning
        onKeyDown={(e) => {
          if (e.key === "/") {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        Type / to insert a block.
      </div>
      {open && (
        <button
          type="button"
          className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            document.execCommand("insertUnorderedList");
            setOpen(false);
          }}
        >
          Bullet list
        </button>
      )}
    </div>
  );
}
