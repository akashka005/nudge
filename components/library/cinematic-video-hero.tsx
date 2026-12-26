"use client";
import { useState, useRef } from "react";

export default function CinematicVideoHero({
  src = "/dusk.webm",
}: { src?: string } = {}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLVideoElement>(null);
  return (
    <section className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm">
      <video
        className="size-full object-cover"
        autoPlay
        muted
        loop
        playsInline
        ref={ref}
        src={src}
      />
      <div className="absolute inset-x-4 bottom-5 text-white">
        <h2 className="font-serif text-4xl">Last light.</h2>
        <button
          type="button"
          className="text-[10px] font-semibold tracking-widest uppercase"
          onClick={() => {
            if (ref.current?.paused) ref.current.play();
            else ref.current?.pause();
            setOpen(!open);
          }}
        >
          {open ? "Play" : "Pause"}
        </button>
      </div>
    </section>
  );
}
