"use client";
import { useState, useRef } from "react";

export default function VideoPlayer({
  src = "/dusk.webm",
}: { src?: string } = {}) {
  const [n, setN] = useState(0);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLVideoElement>(null);
  return (
    <div className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm bg-black">
      <video
        ref={ref}
        src={src}
        playsInline
        muted
        className="size-full object-cover"
        onPlay={() => setOpen(true)}
        onPause={() => setOpen(false)}
        onTimeUpdate={(e) =>
          setN(e.currentTarget.currentTime / e.currentTarget.duration || 0)
        }
      />
      <div className="flex items-center gap-2 absolute inset-x-2 bottom-2 rounded-xl bg-black/50 p-2 text-white">
        <button
          type="button"
          onClick={() => (open ? ref.current?.pause() : ref.current?.play())}
        >
          {open ? "Pause" : "Play"}
        </button>
        <input
          className="w-full accent-white"
          type="range"
          aria-label="Seek"
          value={n * 100}
          onChange={(e) => {
            const v = ref.current;
            if (v && v.duration)
              v.currentTime = (v.duration * +e.target.value) / 100;
          }}
        />
      </div>
    </div>
  );
}
