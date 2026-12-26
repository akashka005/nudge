"use client";
import { useState } from "react";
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
export default function TeamShowcase() {
  const [n, setN] = useState(0);
  const team = [
    ["Mira", "Design"],
    ["Kai", "Research"],
    ["Lena", "Engineer"],
    ["Roy", "Sales"],
  ];
  return (
    <section className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] text-center">
      <h2 className="text-xl font-semibold leading-tight tracking-tight">
        Meet the team
      </h2>
      <div className="flex items-center justify-between gap-2 my-4">
        {team.map(([x], i) => (
          <button
            type="button"
            key={x}
            onClick={() => setN(i)}
            onPointerEnter={() => setN(i)}
            aria-label={x}
          >
            <Portrait name={x} index={i} />
          </button>
        ))}
      </div>
      {team[n].join(" · ")}
    </section>
  );
}
