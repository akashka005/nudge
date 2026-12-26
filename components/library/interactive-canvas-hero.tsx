"use client";
import { useState, useEffect, useRef } from "react";

export default function InteractiveCanvasHero() {
  const [point, setPoint] = useState({ x: 50, y: 50 });
  function movePoint(e: React.PointerEvent<HTMLElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    setPoint({
      x: ((e.clientX - r.left) * 100) / r.width,
      y: ((e.clientY - r.top) * 100) / r.height,
    });
  }
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current?.getContext("2d");
    if (!c) return;
    c.clearRect(0, 0, 540, 380);
    for (let i = 0; i < 42; i++) {
      c.strokeStyle = "hsl(" + (180 + i * 3) + " 80% 65% / .7)";
      c.beginPath();
      c.moveTo(0, i * 9);
      c.quadraticCurveTo(point.x * 5.4, point.y * 6 - 130, 540, 380 - i * 9);
      c.stroke();
    }
  }, [point]);
  return (
    <section
      className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm grid place-items-center"
      onPointerMove={movePoint}
    >
      <canvas
        ref={ref}
        width="540"
        height="380"
        className="absolute inset-0 size-full"
      />
      <b className="relative text-3xl tracking-tighter">Follow the flow.</b>
    </section>
  );
}
