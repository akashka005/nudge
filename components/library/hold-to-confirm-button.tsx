"use client";
import { useState, useEffect, useRef } from "react";
import { motion } from "motion/react";

export default function HoldToConfirmButton({
  onConfirm,
}: { onConfirm?: () => void } = {}) {
  const [n, setN] = useState(0);
  const [open, setOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function stop() {
    if (timer.current) clearTimeout(timer.current);
    setOpen(false);
  }
  function start() {
    stop();
    setN(0);
    setOpen(true);
    timer.current = setTimeout(() => {
      setN(1);
      onConfirm?.();
    }, 1200);
  }
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  return (
    <button
      type="button"
      className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-full bg-zinc-950 px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 focus-visible:outline-orange-500 relative touch-none overflow-hidden select-none"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        start();
      }}
      onPointerUp={stop}
      onPointerCancel={stop}
      onBlur={stop}
      onKeyDown={(e) => {
        if ([" ", "Enter"].includes(e.key) && !e.repeat) start();
      }}
      onKeyUp={stop}
    >
      <motion.span
        className="absolute inset-0 origin-left bg-orange-600"
        animate={{ scaleX: open ? 1 : 0 }}
        transition={{ duration: open ? 1.2 : 0.12 }}
      />
      <span className="relative">{n ? "Confirmed ✓" : "Hold to confirm"}</span>
    </button>
  );
}
