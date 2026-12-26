"use client";
import { useState } from "react";
import { LoaderCircle as ILoaderCircle } from "lucide-react";

export default function StatefulButton({
  save,
}: { save?: () => Promise<void> } = {}) {
  const [n, setN] = useState(0);
  const [s, setS] = useState("");

  return (
    <button
      type="button"
      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500"
      disabled={s === "Saving…"}
      onClick={async () => {
        setS("Saving…");
        try {
          if (save) await save();
          else {
            await new Promise((r) => setTimeout(r, 950));
            if (n % 2) throw Error();
          }
          setS("Saved ✓");
        } catch {
          setS("Failed · Retry");
        } finally {
          setN(n + 1);
        }
      }}
    >
      {s === "Saving…" && <ILoaderCircle className="animate-spin" size={16} />}
      {s || "Save changes"}
    </button>
  );
}
