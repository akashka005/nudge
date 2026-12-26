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
export default function BentoHero() {
  const [n, setN] = useState(0);

  return (
    <div className="relative w-[90%] max-w-[270px] text-sm text-zinc-900 grid h-44 grid-cols-2 gap-2">
      <div className="row-span-2 rounded-2xl bg-black p-4 text-xl font-bold text-white">
        Your daily ritual.
        <button
          type="button"
          className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200 mt-4 block"
          onClick={() => setN((n + 1) % 3)}
        >
          Next →
        </button>
      </div>
      <Product color={["coral", "teal", "#302886"][n]} />
      <div className="grid place-items-center rounded-xl bg-yellow-200">
        SPF 50+
      </div>
    </div>
  );
}
