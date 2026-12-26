"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";

export default function OrbitMesh() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = useRef({ x: 0, y: 0, turn: 0 });
  const reduce = useReducedMotion();

  useEffect(() => {
    const el = canvas.current!;
    const ctx = el.getContext("2d");
    if (!ctx) return;
    let frame = 0,
      x = 0,
      y = 0,
      turn = 0;
    const draw = () => {
      const target = pointer.current;
      const speed = reduce ? 1 : 0.085;
      x += (target.x - x) * speed;
      y += (target.y - y) * speed;
      turn += (target.turn - turn) * speed;
      const w = el.clientWidth,
        h = el.clientHeight;
      const d = Math.min(devicePixelRatio || 1, 2);
      if (el.width !== Math.round(w * d) || el.height !== Math.round(h * d)) {
        el.width = Math.round(w * d);
        el.height = Math.round(h * d);
      }
      ctx.setTransform(d, 0, 0, d, el.width / 2, el.height / 2);
      ctx.clearRect(-w / 2, -h / 2, w, h);
      ctx.globalCompositeOperation = "lighter";
      ctx.rotate(-0.37 + y * 0.6 + turn * 0.15);
      const r = Math.min(h * 0.286, w * 0.202);
      for (let i = 0; i < 172; i++) {
        const p = (i * Math.PI) / 86;
        const a = p * 3 + 0.35 + x * 2.4 + turn;
        const rad = r * (1 + 0.115 * Math.cos(a));
        ctx.beginPath();
        ctx.ellipse(
          rad * Math.cos(p) * 1.25,
          rad * Math.sin(p) * 0.84,
          r * (0.38 + 0.15 * Math.cos(a)),
          r * (0.24 + 0.14 * Math.sin(a)),
          p + 0.72 * Math.sin(a),
          0,
          Math.PI * 2,
        );
        ctx.lineWidth = 0.9;
        ctx.strokeStyle =
          "hsla(" + (246 + 67 * Math.cos(p + turn * 0.9 + x)) + ",98%,69%,.56)";
        ctx.stroke();
      }
      if (
        Math.abs(target.x - x) +
          Math.abs(target.y - y) +
          Math.abs(target.turn - turn) >
        0.001
      )
        frame = requestAnimationFrame(draw);
    };
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    const observer = new ResizeObserver(update);
    observer.observe(el);
    const button = el.parentElement!;
    button.addEventListener("pointermove", update);
    button.addEventListener("pointerleave", update);
    button.addEventListener("click", update);
    draw();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      button.removeEventListener("pointermove", update);
      button.removeEventListener("pointerleave", update);
      button.removeEventListener("click", update);
    };
  }, [reduce]);

  return (
    <button
      type="button"
      aria-label="Reshape orbit"
      className="relative block min-h-[210px] size-full cursor-crosshair rounded-[inherit] bg-[radial-gradient(ellipse,#16112b,#09090e_70%)]"
      onPointerMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointer.current.x = (e.clientX - rect.left) / rect.width - 0.5;
        pointer.current.y = (e.clientY - rect.top) / rect.height - 0.5;
      }}
      onPointerLeave={() => {
        pointer.current.x = 0;
        pointer.current.y = 0;
      }}
      onClick={() => {
        pointer.current.turn += 1.7;
      }}
    >
      <canvas className="absolute inset-0 size-full" ref={canvas} />
    </button>
  );
}
