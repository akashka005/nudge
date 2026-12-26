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
export default function AvatarGroup() {
  const [n, setN] = useState(0);
  const names = ["Mo", "Ari", "Liam", "Jen", "Taylor"];
  return (
    <div className="flex flex-col gap-2 items-center">
      <div className="flex -space-x-3">
        {names.map((x, i) => (
          <motion.button
            type="button"
            key={x}
            whileHover={{ y: -9, zIndex: 5 }}
            onPointerEnter={() => setN(i)}
            onClick={() => setN(i)}
            aria-label={x}
          >
            <Portrait name={x} index={i} />
          </motion.button>
        ))}
      </div>
      <span className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200">
        {names[n]}
      </span>
    </div>
  );
}
