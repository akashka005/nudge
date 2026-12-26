"use client";
import { useId } from "react";

export default function PaperTexture() {
  const id = useId();
  return (
    <div className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm grid place-items-center bg-[#f2e8d0] font-serif text-4xl italic">
      Paper.
      <svg className="absolute -inset-10 size-[150%] opacity-40 mix-blend-multiply">
        <filter id={id}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency=".85"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
        <rect width="100%" height="100%" filter={"url(#" + id + ")"} />
      </svg>
    </div>
  );
}
