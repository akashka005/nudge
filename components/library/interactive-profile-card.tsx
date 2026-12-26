"use client";
import { useState } from "react";
import { motion } from "motion/react";
function Portrait({
  name = "Mira",
  index = 0,
}: {
  name?: string;
  index?: number;
}) {
  return (
    <span
      style={{
        background: ["#ffb697", "#c5bffc", "#b4e6ec", "#fada70"][index % 4],
      }}
      className="inline-grid size-10 shrink-0 place-items-center rounded-full border-2 border-white text-sm font-bold text-zinc-900"
    >
      {name[0]}
    </span>
  );
}
export default function InteractiveProfileCard() {
  const [open, setOpen] = useState(false);

  return (
    <motion.div
      layout
      className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2 items-center"
    >
      <Portrait />
      <b>Mira Brooks</b>
      <span className="text-xs font-normal text-zinc-500">
        Product designer · Oslo
      </span>
      <button
        type="button"
        className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
        onClick={() => setOpen(!open)}
      >
        {open ? "Close profile" : "View profile"}
      </button>
      {open && (
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
          24 projects · 1,420 followers
        </motion.p>
      )}
    </motion.div>
  );
}
