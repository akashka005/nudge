"use client";
import { useState, useId } from "react";

export default function RadioCards() {
  const [n, setN] = useState(0);
  const id = useId();
  return (
    <fieldset className="relative w-[90%] max-w-[270px] text-sm text-zinc-900 flex items-center gap-2">
      {["Personal", "Team"].map((x, i) => (
        <label
          key={x}
          className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] cursor-pointer has-checked:border-orange-500"
        >
          <input
            type="radio"
            name={id}
            checked={n === i}
            onChange={() => setN(i)}
            className="mr-2 accent-orange-600"
          />
          {x}
          <b className="mt-2 block text-xl">{i ? "$24" : "$9"}</b>
        </label>
      ))}
    </fieldset>
  );
}
