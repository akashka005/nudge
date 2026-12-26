"use client";
import { useState } from "react";
import { CornerDownLeft as ICornerDownLeft } from "lucide-react";

export default function CommandPalette({
  pages = ["Inbox", "Projects", "Settings"],
  onNavigate,
}: { pages?: string[]; onNavigate?: (page: string) => void } = {}) {
  const [n, setN] = useState(0);
  const [s, setS] = useState("");
  const rows = pages.filter((x) => x.toLowerCase().includes(s.toLowerCase()));
  const [active, setActive] = useState("");
  function choose(x: string) {
    setActive("Opened " + x);
    onNavigate?.(x);
    setS("");
  }
  return (
    <div
      className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]"
      onKeyDown={(e) => {
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          e.preventDefault();
          setN(
            (n + rows.length + (e.key === "ArrowDown" ? 1 : -1)) %
              (rows.length || 1),
          );
        }
        if (e.key === "Enter" && rows[n]) choose(rows[n]);
        if (e.key === "Escape") setS("");
      }}
    >
      <input
        className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500"
        aria-label="Find a page"
        placeholder="Go to…"
        value={s}
        onChange={(e) => {
          setS(e.target.value);
          setN(0);
        }}
      />
      {rows.map((x, i) => (
        <button
          type="button"
          key={x}
          className="flex items-center justify-between gap-2 w-full rounded-lg p-2"
          style={{ background: i === n ? "#eee" : "transparent" }}
          onClick={() => choose(x)}
        >
          {x}
          <ICornerDownLeft size={13} />
        </button>
      ))}
      {!rows.length && "No pages"}
      <small>{active}</small>
    </div>
  );
}
