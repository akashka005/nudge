"use client";
import { useState } from "react";

export default function ApiPlayground() {
  const [s, setS] = useState("");
  const [path, setPath] = useState("/icon.svg");
  return (
    <form
      className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setS("Sending…");
        try {
          const url = new URL(path, location.href);
          if (url.origin !== location.origin || !path.startsWith("/"))
            throw Error();
          const r = await fetch(url, {
            credentials: "omit",
            redirect: "error",
          });
          setS(r.status + " " + (await r.text()).slice(0, 500));
        } catch {
          setS("Use a local GET endpoint");
        }
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <input
          aria-label="Local path"
          className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500"
          value={path}
          onChange={(e) => setPath(e.target.value)}
        />
        <button
          type="submit"
          className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
        >
          GET
        </button>
      </div>
      <pre className="max-h-20 overflow-auto text-xs">
        {s || "Same-origin requests only"}
      </pre>
    </form>
  );
}
