"use client";

export default function ReasoningSummaryPanel({
  summary = "Compared the supplied report with the quarterly totals and highlighted differences above five percent.",
}: { summary?: string } = {}) {
  return (
    <details className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <summary className="cursor-pointer">Approach summary</summary>
      <p className="text-xs font-normal text-zinc-500 mt-2">{summary}</p>
    </details>
  );
}
