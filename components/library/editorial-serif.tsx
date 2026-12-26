"use client";
import { useState } from "react";

export default function EditorialSerif() {
  const [open, setOpen] = useState(false);

  return (
    <button
      type="button"
      className="relative w-[90%] max-w-[270px] text-sm text-zinc-900 text-left"
      onClick={() => setOpen(!open)}
    >
      <span className="text-[10px] font-semibold tracking-widest uppercase">
        The typography collection
      </span>
      <p className="font-serif text-4xl leading-none">
        Make every <i>{open ? "line sing." : "word count."}</i>
      </p>
    </button>
  );
}
