"use client";
import { useState, useId } from "react";
import { motion } from "motion/react";

export default function FloatingNavbar() {
  const [n, setN] = useState(0);
  const tabs = ["Home", "Work", "About"];
  const id = useId();
  return (
    <nav className="flex items-center gap-2 rounded-full bg-zinc-900 p-1 text-white shadow-lg">
      {tabs.map((t, i) => (
        <button
          type="button"
          key={t}
          aria-current={n === i ? "page" : undefined}
          className="relative isolate rounded-full px-3 py-2 text-xs"
          onClick={() => setN(i)}
        >
          {i === n && (
            <motion.span
              layoutId={id}
              className="absolute inset-0 -z-10 rounded-full bg-orange-500"
            />
          )}
          {t}
        </button>
      ))}
    </nav>
  );
}
