"use client";
import { useRef } from "react";

export default function GlassDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <div className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm grid place-items-center bg-[radial-gradient(ellipse_at_70%_20%,#ffae73,transparent_45%),radial-gradient(ellipse_at_20%_90%,#3730a3,transparent_55%),linear-gradient(45deg,#c7d2fe,#ec4899)]">
      <button
        type="button"
        className="rounded-2xl border border-white/40 bg-white/20 p-4 text-white shadow-lg backdrop-blur-md"
        onClick={() => ref.current?.showModal()}
      >
        Open dialog
      </button>
      <dialog
        ref={ref}
        className="m-auto w-64 rounded-2xl bg-transparent backdrop:bg-black/30"
      >
        <form
          method="dialog"
          className="rounded-2xl border border-white/40 bg-white/20 p-4 text-white shadow-lg backdrop-blur-md bg-[radial-gradient(ellipse_at_70%_20%,#ffae73,transparent_45%),radial-gradient(ellipse_at_20%_90%,#3730a3,transparent_55%),linear-gradient(45deg,#c7d2fe,#ec4899)] flex flex-col gap-2"
        >
          <strong>Save changes?</strong>
          <button
            type="submit"
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
          >
            Done
          </button>
        </form>
      </dialog>
    </div>
  );
}
