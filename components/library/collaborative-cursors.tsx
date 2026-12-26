"use client";
import { useState, useEffect, useRef } from "react";
import { motion } from "motion/react";
import { MousePointer2 as IMousePointer2 } from "lucide-react";

export default function CollaborativeCursors() {
  const [point, setPoint] = useState({ x: 50, y: 50 });
  const channel = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    if (!("BroadcastChannel" in window)) return;
    const c = (channel.current = new BroadcastChannel("nudge-presence"));
    c.onmessage = (e) => {
      if (Number.isFinite(e.data?.x) && Number.isFinite(e.data?.y))
        setPoint(e.data);
    };
    return () => c.close();
  }, []);
  return (
    <div
      className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm bg-white"
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        channel.current?.postMessage({
          x: ((e.clientX - r.left) / r.width) * 100,
          y: ((e.clientY - r.top) / r.height) * 100,
        });
      }}
    >
      <span className="absolute inset-0 grid place-items-center text-xs text-zinc-500">
        Open in a second tab
      </span>
      <motion.div
        className="absolute text-indigo-600"
        animate={{ left: point.x + "%", top: point.y + "%" }}
      >
        <IMousePointer2 fill="currentColor" />
        <span className="rounded-lg bg-indigo-600 p-1 text-xs text-white">
          Peer
        </span>
      </motion.div>
    </div>
  );
}
