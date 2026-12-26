"use client";
import { useId } from "react";

export default function CausticLight() {
  const id = useId();
  return (
    <svg className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm bg-cyan-700">
      <filter id={id}>
        <feTurbulence baseFrequency=".019" numOctaves="2" seed="7">
          <animate
            attributeName="baseFrequency"
            dur="12s"
            values=".019;.032;.019"
            repeatCount="indefinite"
          />
        </feTurbulence>
        <feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 8 -4" />
      </filter>
      <rect width="100%" height="100%" filter={"url(#" + id + ")"} />
    </svg>
  );
}
