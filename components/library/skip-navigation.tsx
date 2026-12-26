"use client";
import { useId } from "react";

export default function SkipNavigation({
  target,
  children,
}: { target?: string; children?: React.ReactNode } = {}) {
  const id = useId();
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <a
        className="sr-only rounded bg-zinc-900 p-2 text-white focus:not-sr-only"
        href={"#" + (target ?? id)}
      >
        Skip navigation
      </a>
      {children ?? (
        <>
          <p className="text-xs font-normal text-zinc-500">
            Tab here to reveal the skip link.
          </p>
          <a href="#components">Components</a>
          <p id={id} tabIndex={-1} className="focus:ring-2">
            Main content
          </p>
        </>
      )}
    </div>
  );
}
