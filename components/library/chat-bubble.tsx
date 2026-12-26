"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function ChatBubble() {
  const [s, setS] = useState("");
  const [list, setList] = useState(["Ready to launch?"]);
  return (
    <form
      className="relative w-[90%] max-w-[270px] text-sm text-zinc-900 flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (s.trim()) {
          setList([...list, s]);
          setS("");
        }
      }}
    >
      <div className="flex flex-col gap-2 max-h-32 overflow-y-auto">
        {list.map((x, i) => (
          <motion.span
            initial={{ y: 6 }}
            animate={{ y: 0 }}
            key={i}
            className={
              i
                ? "self-end rounded-xl bg-black px-3 py-2 text-white"
                : "self-start rounded-xl bg-white px-3 py-2"
            }
          >
            {x}
          </motion.span>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <input
          className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500"
          aria-label="Message"
          placeholder="Reply…"
          value={s}
          onChange={(e) => setS(e.target.value)}
        />
        <button
          type="submit"
          className="inline-grid size-9 shrink-0 place-items-center rounded-full bg-zinc-100 text-zinc-900 hover:bg-zinc-200"
        >
          ↑
        </button>
      </div>
    </form>
  );
}
