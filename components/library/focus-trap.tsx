"use client";
import { useRef } from "react";

export default function FocusTrap({
  trigger = "Trap focus",
  children,
}: { trigger?: string; children?: React.ReactNode } = {}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
        onClick={() => ref.current?.showModal()}
      >
        {trigger}
      </button>
      <dialog
        aria-label="Focus trap"
        ref={ref}
        className="m-auto w-72 rounded-2xl bg-white p-5 text-zinc-950 shadow-xl backdrop:bg-black/35"
      >
        {children ?? (
          <label>
            Press Tab to cycle focus
            <input
              className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500 my-3"
              placeholder="Name"
            />
          </label>
        )}
        <button
          type="button"
          className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
          onClick={() => ref.current?.close()}
        >
          Close
        </button>
      </dialog>
    </>
  );
}
