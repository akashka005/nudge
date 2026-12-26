"use client";
import { useState } from "react";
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
export default function ProductCard({ onAdd }: { onAdd?: () => void } = {}) {
  const [n, setN] = useState(0);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <Product />
      <div className="flex items-center justify-between gap-2 mt-2">
        <b>Sola · SPF 50+</b>$24
      </div>
      <button
        type="button"
        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500 mt-2 w-full"
        onClick={() => {
          setN(n + 1);
          onAdd?.();
        }}
      >
        Add to cart {n > 0 ? "· " + n : ""}
      </button>
    </div>
  );
}
