"use client";
import { useState } from "react";
import { FolderOpen as IFolderOpen } from "lucide-react";

export default function EmptyState() {
  const [n, setN] = useState(0);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2 items-center">
      <IFolderOpen className="text-orange-500" size={44} />
      {n ? "Untitled folder" : "No folders yet"}
      <button
        type="button"
        className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
        onClick={() => setN(1 - n)}
      >
        {n ? "Delete folder" : "+ New folder"}
      </button>
    </div>
  );
}
