"use client";
import { useState, useEffect } from "react";

export default function AudioPlayer() {
  const [n, setN] = useState(0);
  const [s, setS] = useState("");
  const [bars, setBars] = useState(
    Array.from({ length: 40 }, (_, i) => 0.5 + 0.4 * Math.sin(i)),
  );
  useEffect(
    () => () => {
      if (s) URL.revokeObjectURL(s);
    },
    [s],
  );
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <label className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200 cursor-pointer">
        Choose local audio
        <input
          className="sr-only"
          type="file"
          accept="audio/*"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            setS(URL.createObjectURL(f));
            const ac = new AudioContext();
            try {
              const b = (
                await ac.decodeAudioData(await f.arrayBuffer())
              ).getChannelData(0);
              setBars(
                Array.from({ length: 40 }, (_, i) =>
                  Math.max(
                    ...b
                      .slice((i * b.length) / 40, (i * b.length) / 40 + 512)
                      .map(Math.abs),
                  ),
                ),
              );
            } finally {
              await ac.close();
            }
          }}
        />
      </label>
      <div className="flex h-14 items-center gap-0.5">
        {bars.map((v, i) => (
          <span
            key={i}
            className="grow rounded bg-zinc-300"
            style={{
              height: 4 + v * 46,
              background: i < n * 40 ? "#ff5925" : undefined,
            }}
          />
        ))}
      </div>
      <audio
        controls
        src={s || undefined}
        className="h-9 w-full"
        onTimeUpdate={(e) =>
          setN(e.currentTarget.currentTime / e.currentTarget.duration || 0)
        }
      />
    </div>
  );
}
