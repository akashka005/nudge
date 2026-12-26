"use client";
import { useState, useEffect, useRef } from "react";

export default function ScrollDrivenVideo({
  src = "/dusk.webm",
}: { src?: string } = {}) {
  const [n, setN] = useState(0);
  const v = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (v.current?.duration) v.current.currentTime = n * v.current.duration;
  }, [n]);
  return (
    <div
      tabIndex={0}
      aria-label="Scroll preview"
      className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm overflow-y-auto! overscroll-contain"
      onScroll={(e) =>
        setN(
          e.currentTarget.scrollTop /
            Math.max(
              1,
              e.currentTarget.scrollHeight - e.currentTarget.clientHeight,
            ),
        )
      }
    >
      <div className="relative h-[740px]">
        <div className="sticky top-0 h-[210px] overflow-hidden">
          <video
            muted
            playsInline
            ref={v}
            src={src}
            preload="auto"
            className="size-full object-cover"
          />
          <span className="absolute right-3 bottom-3 rounded-full bg-black/55 px-3 py-1 text-xs text-white">
            Scroll ↓
          </span>
        </div>
      </div>
    </div>
  );
}
