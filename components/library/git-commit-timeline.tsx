"use client";

export default function GitCommitTimeline() {
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      {["Add gallery", "Refine motion", "Initial layout"].map((x, i) => (
        <details key={x} className="border-l-2 border-orange-400 pl-2">
          <summary className="cursor-pointer">{x}</summary>
          <code className="text-xs font-normal text-zinc-500">
            {["e1a93bc", "e689aa2", "a7014ee"][i]} · Mira · {3 + i} files
          </code>
        </details>
      ))}
    </div>
  );
}
