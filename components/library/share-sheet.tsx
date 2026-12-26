"use client";
import { useState, useEffect } from "react";

export default function ShareSheet() {
  const [s, setS] = useState("");
  const [url, setUrl] = useState("");
  useEffect(() => {
    const id = requestAnimationFrame(() => setUrl(location.href));
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <b>Share this page</b>
      <a href={"mailto:?body=" + encodeURIComponent(url)}>Email ↗</a>
      <a
        href={
          "https://www.linkedin.com/sharing/share-offsite/?url=" +
          encodeURIComponent(url)
        }
        target="_blank"
        rel="noreferrer"
      >
        LinkedIn ↗
      </a>
      <button
        type="button"
        className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setS("Copied");
          } catch {
            setS(url);
          }
        }}
      >
        {s || "Copy link"}
      </button>
    </div>
  );
}
