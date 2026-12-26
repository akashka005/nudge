"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function ShoppingCartDrawer() {
  const [open, setOpen] = useState(false);
  const [n, setN] = useState(1);
  return (
    <div className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm grid place-items-center">
      <button
        type="button"
        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
        onClick={() => setOpen(true)}
      >
        Cart · {n}
      </button>
      {open && (
        <motion.div
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          className="flex flex-col gap-2 absolute inset-y-0 right-0 w-52 bg-white p-4 shadow-xl"
        >
          <div className="flex items-center justify-between gap-2">
            Cart
            <button type="button" onClick={() => setOpen(false)}>
              Close
            </button>
          </div>
          <p>Sola × {n}</p>
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              className="inline-grid size-9 shrink-0 place-items-center rounded-full bg-zinc-100 text-zinc-900 hover:bg-zinc-200"
              disabled={!n}
              onClick={() => setN(n - 1)}
            >
              −
            </button>
            ${n * 24}
            <button
              type="button"
              className="inline-grid size-9 shrink-0 place-items-center rounded-full bg-zinc-100 text-zinc-900 hover:bg-zinc-200"
              onClick={() => setN(n + 1)}
            >
              +
            </button>
          </div>
        </motion.div>
      )}
    </div>
  );
}
