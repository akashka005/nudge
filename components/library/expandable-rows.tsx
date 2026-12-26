"use client";

export default function ExpandableRows() {
  const data = [
    ["Studio", 42],
    ["Atlas", 15],
    ["Onyx", 30],
    ["Nova", 23],
    ["Sage", 65],
    ["Pixel", 4],
  ] as const;
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2 max-h-44 overflow-auto">
      {data.slice(0, 4).map(([k, v]) => (
        <details key={k}>
          <summary className="cursor-pointer">
            {k} · {v} tasks
          </summary>
          <p className="text-xs font-normal text-zinc-500 ml-4 py-2">
            {v - 2} complete · 2 in review
          </p>
        </details>
      ))}
    </div>
  );
}
