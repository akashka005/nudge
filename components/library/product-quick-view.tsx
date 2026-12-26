"use client";
import { useState } from "react";
import { motion } from "motion/react";
function Product({ color = "#ff6225" }: { color?: string }) {
  return (
    <span className="relative mx-auto block h-[92px] w-20 -rotate-12">
      <span
        style={{ backgroundColor: color }}
        className="absolute top-3 left-2 h-[72px] w-16 rounded-[18px] border border-black/10 bg-[linear-gradient(100deg,#0001,#fff5_18%,transparent_45%,#0002_90%)] shadow-lg"
      />
      <span className="absolute top-0 left-4 h-5 w-12 rounded-t-lg bg-zinc-900 bg-[repeating-linear-gradient(90deg,#fff2_0_1px,transparent_1px_3px)]" />
      <span className="absolute top-8 left-4 font-serif text-xl font-bold italic text-white">
        Sola
      </span>
      <span className="absolute bottom-4 left-4 text-[7px] font-bold text-white">
        SPF 50+
      </span>
    </span>
  );
}
export default function ProductQuickView() {
  const [open, setOpen] = useState(false);

  return (
    <motion.div
      layout
      className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]"
    >
      <div className="flex items-center justify-between gap-2">
        <Product />
        <button
          type="button"
          className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
          onClick={() => setOpen(!open)}
        >
          {open ? "Close" : "Quick view"}
        </button>
      </div>
      {open && (
        <p className="mt-2">
          Sola Daily · $24
          <br />
          Mineral sunscreen, 50 ml.
        </p>
      )}
    </motion.div>
  );
}
