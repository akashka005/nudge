"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { PanelLeft as IPanelLeft } from "lucide-react";

export default function FloatingSidebar() {
  const [n, setN] = useState(0);
  const [open, setOpen] = useState(true);
  return (
    <motion.nav
      animate={{ width: open ? 184 : 58 }}
      className="flex flex-col gap-2 rounded-2xl bg-white p-2 text-xs text-black shadow-lg"
    >
      <button
        type="button"
        className="inline-grid size-9 shrink-0 place-items-center rounded-full bg-zinc-100 text-zinc-900 hover:bg-zinc-200"
        aria-label="Toggle sidebar"
        onClick={() => setOpen(!open)}
      >
        <IPanelLeft size={17} />
      </button>
      {["⌂ Home", "✧ Discover", "⚙ Settings"].map((v, i) => (
        <button
          type="button"
          key={i}
          aria-label={v}
          aria-pressed={i === n}
          className="rounded-lg p-2 text-left whitespace-nowrap aria-pressed:bg-zinc-100"
          onClick={() => setN(i)}
        >
          {open ? v : v[0]}
        </button>
      ))}
    </motion.nav>
  );
}
