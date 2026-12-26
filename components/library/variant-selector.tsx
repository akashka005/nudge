"use client";
import { useState } from "react";

export default function VariantSelector() {
  const [n, setN] = useState(0);
  const [active, setActive] = useState(0);
  const sizes = ["XS", "S", "M", "L", "XL"],
    colors = ["coral", "tan", "slateblue"];
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      Size · {sizes[n]}
      <div className="flex items-center gap-2">
        {sizes.map((x, i) => (
          <button
            type="button"
            className="inline-grid size-9 shrink-0 place-items-center rounded-full bg-zinc-100 text-zinc-900 hover:bg-zinc-200 aria-pressed:bg-black! aria-pressed:text-white!"
            aria-pressed={n === i}
            key={x}
            onClick={() => setN(i)}
          >
            {x}
          </button>
        ))}
      </div>
      Color · {colors[active]}
      <div className="flex items-center gap-2">
        {colors.map((x, i) => (
          <button
            type="button"
            aria-label={x}
            key={x}
            onClick={() => setActive(i)}
            style={{
              background: x,
              outline: active === i ? "2px solid black" : undefined,
            }}
            className="size-6 rounded-full"
          />
        ))}
      </div>
    </div>
  );
}
