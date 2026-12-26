"use client";
import { useState } from "react";
import { Pencil as IPencil } from "lucide-react";

export default function InlineEditableField() {
  const [open, setOpen] = useState(false);
  const [s, setS] = useState("Untitled project");
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      {open ? (
        <input
          aria-label="Edit name"
          className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500"
          autoFocus
          defaultValue={s}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              e.currentTarget.value = s;
              setOpen(false);
            }
          }}
          onBlur={(e) => {
            setS(e.target.value.trim() || s);
            setOpen(false);
          }}
        />
      ) : (
        <button
          type="button"
          className="flex items-center justify-between gap-2 w-full"
          onClick={() => setOpen(true)}
        >
          {s}
          <IPencil size={15} />
        </button>
      )}
    </div>
  );
}
