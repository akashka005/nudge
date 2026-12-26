"use client";

export default function ScrollArea({
  label = "Scrollable list",
  height = 160,
  children,
}: { label?: string; height?: number; children?: React.ReactNode } = {}) {
  return (
    <section
      tabIndex={0}
      aria-label={label}
      className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] overflow-auto overscroll-contain [scrollbar-color:#fa5c26_#eee] [scrollbar-width:thin]"
      style={{ maxHeight: height }}
    >
      {children ??
        Array.from({ length: 20 }, (_, i) => (
          <div className="border-b border-zinc-100 p-2" key={i}>
            Item {i + 1}
          </div>
        ))}
    </section>
  );
}
