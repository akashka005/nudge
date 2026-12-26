"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { playSound } from "./ui-sound";

export function Folder({
  color = "orange",
  size = "md",
}: {
  color?: "orange" | "blue" | "black";
  size?: "sm" | "md" | "lg";
}) {
  const [hovered, setHovered] = useState(false);
  const [open, setOpen] = useState(false);

  const scale = size === "sm" ? 0.72 : size === "lg" ? 1.2 : 1;
  const active = hovered || open;

  const palette = {
    orange: {
      back: "linear-gradient(180deg, #d94600 0%, #9f3200 100%)",
      front: "linear-gradient(180deg, #ff6b26 0%, #F75001 52%, #c93f00 100%)",
      tab: "#d94600",
      edge: "rgba(255, 224, 198, 0.36)",
    },
    blue: {
      back: "linear-gradient(180deg, #165ec7 0%, #0e3d85 100%)",
      front: "linear-gradient(180deg, #4393ff 0%, #1A73F2 55%, #1254b8 100%)",
      tab: "#165ec7",
      edge: "rgba(210, 232, 255, 0.35)",
    },
    black: {
      back: "linear-gradient(180deg, #27272a 0%, #121214 100%)",
      front: "linear-gradient(180deg, #323236 0%, #1b1b1e 55%, #111113 100%)",
      tab: "#27272a",
      edge: "rgba(255, 255, 255, 0.16)",
    },
  }[color];

  const cards = [
    {
      label: "fluid-orb.tsx",
      badge: "WebGL",
      accent: "#F75001",
      rot: open ? -16 : hovered ? -9 : -3,
      x: open ? -52 : hovered ? -26 : -4,
      y: open ? -54 : hovered ? -28 : -4,
    },
    {
      label: "gooey-nav.tsx",
      badge: "Motion",
      accent: "#1A73F2",
      rot: open ? 1 : hovered ? 0.5 : 0,
      x: 0,
      y: open ? -68 : hovered ? -38 : -8,
    },
    {
      label: "spring-deck.tsx",
      badge: "Physics",
      accent: "#34C759",
      rot: open ? 16 : hovered ? 9 : 3,
      x: open ? 52 : hovered ? 26 : 4,
      y: open ? -52 : hovered ? -26 : -4,
    },
  ];

  return (
    <button
      type="button"
      aria-pressed={open}
      aria-label="Toggle interactive 3D folder"
      onClick={() => {
        setOpen((v) => !v);
        playSound(open ? "clack" : "pop");
      }}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="relative flex items-center justify-center select-none focus-visible:outline-none"
      style={{
        width: 220 * scale,
        height: 175 * scale,
        perspective: 900,
      }}
    >
      <div
        className="relative"
        style={{
          width: 196 * scale,
          height: 136 * scale,
          transformStyle: "preserve-3d",
        }}
      >
        {/* Back tab */}
        <div
          className="absolute -top-3.5 left-0 h-6 w-20 rounded-t-xl"
          style={{ background: palette.tab }}
        />
        {/* Back plate */}
        <div
          className="absolute inset-0 rounded-2xl border border-white/10"
          style={{ background: palette.back }}
        />

        {/* Fanning inner cards */}
        {cards.map((card, i) => (
          <motion.div
            key={card.label}
            animate={{
              x: card.x * scale,
              y: card.y * scale,
              rotate: card.rot,
              scale: active ? 1 : 0.94,
            }}
            transition={{
              type: "spring",
              stiffness: 340,
              damping: 24,
              delay: i * 0.025,
            }}
            className="absolute left-3 right-3 top-3 h-24 rounded-xl border border-white/15 bg-[#121214] p-3 text-left shadow-xl"
          >
            <div className="flex items-center justify-between">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ background: card.accent }}
              />
              <span className="font-mono text-[9px] uppercase tracking-wider text-neutral-400">
                {card.badge}
              </span>
            </div>
            <div className="mt-2 font-mono text-[11px] font-medium text-white">
              {card.label}
            </div>
            <div className="mt-2 space-y-1.5">
              <div className="h-1.5 w-3/4 rounded-full bg-white/12" />
              <div className="h-1.5 w-1/2 rounded-full bg-white/8" />
            </div>
          </motion.div>
        ))}

        {/* Front 3D-tilting flap */}
        <motion.div
          animate={{
            rotateX: open ? -34 : hovered ? -20 : 0,
            y: open ? 8 : hovered ? 4 : 0,
          }}
          transition={{ type: "spring", stiffness: 320, damping: 24 }}
          style={{
            transformOrigin: "bottom center",
            background: palette.front,
            boxShadow: `inset 0 1px 0 ${palette.edge}, 0 18px 34px -14px rgba(0,0,0,0.65)`,
          }}
          className="absolute inset-x-0 bottom-0 h-[112px] rounded-2xl border border-white/15 p-4 flex flex-col justify-between text-left"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-widest text-white/75">
              Nudge / UI
            </span>
            <span className="rounded-full bg-black/25 px-2 py-0.5 font-mono text-[10px] text-white/90">
              {open ? "Open" : "274"}
            </span>
          </div>
          <div className="flex items-end justify-between">
            <span className="text-xs font-semibold tracking-tight text-white">
              {open ? "Click to close" : "Hover or click"}
            </span>
            <span className="h-1.5 w-8 rounded-full bg-white/30" />
          </div>
        </motion.div>
      </div>
    </button>
  );
}
