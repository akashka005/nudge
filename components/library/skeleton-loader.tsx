"use client";

export default function SkeletonLoader() {
  return (
    <div
      className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2 animate-pulse"
      role="status"
      aria-label="Loading content"
    >
      <span className="size-10 rounded-full bg-zinc-200" />
      {[95, 82, 48].map((w) => (
        <span
          key={w}
          style={{ width: w + "%" }}
          className="h-3 rounded bg-zinc-200"
        />
      ))}
    </div>
  );
}
