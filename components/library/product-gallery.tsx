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
export default function ProductGallery() {
  const [n, setN] = useState(0);
  const [open, setOpen] = useState(false);
  const colors = ["coral", "teal", "#7862ce"];
  return (
    <div className="flex flex-col gap-2">
      <motion.button
        type="button"
        aria-label="Toggle zoom"
        onClick={() => setOpen(!open)}
        animate={{ scale: open ? 1.55 : 1 }}
      >
        <Product color={colors[n]} />
      </motion.button>
      <div className="flex items-center gap-2 relative mt-6">
        {colors.map((x, i) => (
          <button
            type="button"
            key={x}
            aria-label={"Variant " + i}
            className="size-7 rounded-full"
            style={{
              background: x,
              outline: n === i ? "2px solid #333" : undefined,
            }}
            onClick={() => setN(i)}
          />
        ))}
      </div>
    </div>
  );
}
