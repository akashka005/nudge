"use client";

export default function ResponsiveGrid({
  minimum = 76,
  children = Array.from({ length: 6 }, (_, i) => (
    <span
      className="grid place-items-center h-14 rounded-lg bg-zinc-200 text-sm text-zinc-900"
      key={i}
    >
      {i + 1}
    </span>
  )),
}: { minimum?: number; children?: React.ReactNode } = {}) {
  return (
    <div
      className="grid w-full max-w-3xl gap-2 p-4"
      style={{
        gridTemplateColumns:
          "repeat(auto-fit,minmax(min(100%," + minimum + "px),1fr))",
      }}
    >
      {children}
    </div>
  );
}
