"use client";

import { useId, useState } from "react";
import { motion } from "motion/react";
import { Columns3, LayoutGrid, List } from "lucide-react";

const views = [LayoutGrid, List, Columns3];

export default function ViewSwitcher({
  onChange,
}: {
  onChange?: (index: number) => void;
}) {
  const [view, setView] = useState(0);
  const id = useId();
  return (
    <div
      role="group"
      aria-label="View mode"
      className="flex rounded-2xl bg-[#e9e9ea] p-1.5 shadow-[inset_0_1px_3px_#0001]"
    >
      {views.map((Icon, i) => (
        <button
          type="button"
          key={i}
          aria-label={["Grid", "List", "Columns"][i]}
          className="relative isolate grid h-12 w-14 cursor-pointer place-items-center text-neutral-500 aria-pressed:text-neutral-950"
          aria-pressed={view === i}
          onClick={() => {
            setView(i);
            onChange?.(i);
          }}
        >
          {view === i && (
            <motion.span
              layoutId={id}
              transition={{ type: "spring", stiffness: 420, damping: 30 }}
              className="absolute inset-0 -z-10 rounded-[11px] bg-white shadow-[0_2px_4px_#0002]"
            />
          )}
          <Icon size={21} strokeWidth={1.8} />
        </button>
      ))}
    </div>
  );
}
