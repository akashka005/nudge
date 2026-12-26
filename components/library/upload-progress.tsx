"use client";
import { useState, useEffect } from "react";
import { Upload as IUpload } from "lucide-react";

export default function UploadProgress() {
  const [open, setOpen] = useState(false);
  const [score, setScore] = useState(72);
  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => setScore((v) => Math.min(v + 1, 100)), 80);
    return () => clearInterval(t);
  }, [open]);
  useEffect(() => {
    if (score === 100 && open) {
      const t = setTimeout(() => setOpen(false), 0);
      return () => clearTimeout(t);
    }
  }, [score, open]);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <IUpload size={17} />
        {score === 100 ? "Complete" : "Uploading assets"}
        <span>{score}%</span>
      </div>
      <progress className="w-full accent-orange-600" value={score} max={100} />
      <button
        type="button"
        className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
        onClick={() => {
          if (score === 100) setScore(0);
          setOpen(!open);
        }}
      >
        {score === 100 ? "Replay" : open ? "Pause" : "Resume"}
      </button>
    </div>
  );
}
