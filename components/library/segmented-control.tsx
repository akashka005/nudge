"use client";
import { useState, useId } from "react";
import { motion } from "motion/react";

export default function SegmentedControl({
  options = ["Day", "Week", "Month"],
  onChange,
}: { options?: string[]; onChange?: (v: string) => void } = {}) {
  const [n, setN] = useState(0);
  const id = useId();
  return (
    <div className="flex items-center gap-2 rounded-xl bg-zinc-200 p-1">
      {options.map((x, i) => (
        <button
          type="button"
          className="relative isolate rounded-xl px-3 py-2 text-xs font-medium text-black"
          key={x}
          aria-pressed={n === i}
          onClick={() => {
            setN(i);
            onChange?.(x);
          }}
        >
          {n === i && (
            <motion.span
              layoutId={id}
              className="absolute inset-0 -z-10 rounded-lg bg-white shadow"
            />
          )}
          {x}
        </button>
      ))}
    </div>
  );
}
