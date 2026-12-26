"use client";

import { useState, useSyncExternalStore } from "react";
import { motion } from "motion/react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Moon,
  Play,
  Search,
  Sparkles,
  Sun,
  Terminal,
  Volume2,
  VolumeX,
} from "lucide-react";
import { RareFlower } from "./ui/rare-flower";
import { FluidOrb } from "./ui/fluid-orb";
import { Folder } from "./ui/folder-component";
import { GravityLetters } from "./ui/gravity-letters";
import { DurationPicker } from "./ui/duration-picker";
import { SoundOrbs } from "./ui/sound-orbs";
import { SpotlightCard } from "./ui/spotlight-card";
import { SpringLab } from "./ui/spring-lab";
import { ScratchCard } from "./ui/scratch-card";
import { SwipeDeck } from "./ui/swipe-deck";
import { KineticText, ScrambleText } from "./ui/kinetic-text";
import { ComponentMarquee, type MarqueeGroup } from "./ui/component-marquee";
import {
  getSoundsMuted,
  playSound,
  setSoundsMuted,
  subscribeSoundMute,
} from "./ui/ui-sound";

const ORB_SWATCHES = [
  { hex: "#F75001", name: "Tangerine" },
  { hex: "#1A73F2", name: "Cobalt" },
  { hex: "#FF3B30", name: "Crimson" },
  { hex: "#34C759", name: "Emerald" },
  { hex: "#AF52DE", name: "Violet" },
];

const STACK_ITEMS = [
  "React 19",
  "Next.js 16",
  "Tailwind CSS 4",
  "Motion",
  "TypeScript",
  "WebGL",
  "Web Audio",
  "AI-Ready Prompts",
];

type PkgMgr = "npm" | "pnpm" | "bun";
const PKG_CMDS: Record<PkgMgr, string> = {
  npm: "npm install motion lucide-react",
  pnpm: "pnpm add motion lucide-react",
  bun: "bun add motion lucide-react",
};

type ShowcaseProps = {
  count: number;
  savedCount: number;
  marqueeGroups: MarqueeGroup[];
  activeGroup: string;
  onSelectGroup: (groupName: string) => void;
  onLibrary: () => void;
  onDemo: () => void;
  onTheme: () => void;
  onSearch: () => void;
  onSaved: () => void;
  onAll: () => void;
};

export function Showcase({
  count,
  savedCount,
  marqueeGroups,
  activeGroup,
  onSelectGroup,
  onLibrary,
  onDemo,
  onTheme,
  onSearch,
  onSaved,
  onAll,
}: ShowcaseProps) {
  const [pkgMgr, setPkgMgr] = useState<PkgMgr>("npm");
  const [copied, setCopied] = useState(false);
  const [orbColor, setOrbColor] = useState("#F75001");
  const [folderColor, setFolderColor] = useState<"orange" | "blue" | "black">(
    "orange",
  );
  const muted = useSyncExternalStore(
    subscribeSoundMute,
    getSoundsMuted,
    () => false,
  );

  const installCmd = PKG_CMDS[pkgMgr];

  async function copyInstall() {
    try {
      await navigator.clipboard.writeText(installCmd);
      setCopied(true);
      playSound("confirm");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onLibrary();
    }
  }

  function toggleSound() {
    const next = !muted;
    setSoundsMuted(next);
    if (!next) playSound("sparkle", true);
  }

  return (
    <div id="top" className="relative mx-auto w-full max-w-[1260px] px-4 sm:px-6">
      {/* Floating 3-Pill RareUI Navbar */}
      <header className="sticky top-4 z-40 flex flex-wrap items-center justify-between gap-2 py-2">
        {/* Left Pill: Brand */}
        <a
          href="#top"
          onClick={() => playSound("tick")}
          className="inline-flex h-11 items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--pill-bg)] px-4 backdrop-blur-xl transition-colors hover:border-[var(--border-hi)]"
        >
          <RareFlower className="h-5 w-5 text-[var(--accent)]" />
          <span className="text-[15px] font-semibold tracking-tight text-[var(--fg)]">
            Nudge
          </span>
          <span className="hidden rounded-full bg-[var(--accent-soft)] px-2 py-0.5 font-mono text-[10px] font-semibold text-[var(--accent)] sm:inline-block">
            STUDIO
          </span>
        </a>

        {/* Center Pill: Navigation */}
        <nav
          aria-label="Primary"
          className="hidden h-11 items-center rounded-full border border-[var(--border)] bg-[var(--pill-bg)] px-1.5 backdrop-blur-xl md:flex"
        >
          <a
            href="#top"
            onClick={() => playSound("tick")}
            className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--fg)] transition-colors hover:bg-white/6"
          >
            Home
          </a>
          <span className="h-3.5 w-px bg-[var(--border)]" aria-hidden="true" />
          <a
            href="#bento"
            onClick={() => playSound("tick")}
            className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--muted)] transition-colors hover:text-[var(--fg)]"
          >
            Showcase
          </a>
          <span className="h-3.5 w-px bg-[var(--border)]" aria-hidden="true" />
          <a
            href="#physics-lab"
            onClick={() => playSound("tick")}
            className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--muted)] transition-colors hover:text-[var(--fg)]"
          >
            Spring Lab
          </a>
          <span className="h-3.5 w-px bg-[var(--border)]" aria-hidden="true" />
          <button
            type="button"
            onClick={() => {
              playSound("tick");
              onAll();
            }}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--muted)] transition-colors hover:text-[var(--fg)]"
          >
            Components
            <span className="font-mono text-[11px] text-[var(--accent)]">
              [{count}]
            </span>
          </button>
          <span className="h-3.5 w-px bg-[var(--border)]" aria-hidden="true" />
          <button
            type="button"
            onClick={() => {
              playSound("tick");
              onSaved();
            }}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[var(--muted)] transition-colors hover:text-[var(--fg)]"
          >
            Saved
            {savedCount > 0 && (
              <span className="rounded-full bg-[var(--accent)] px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none text-[var(--accent-fg,#fff)]">
                {savedCount}
              </span>
            )}
          </button>
        </nav>

        {/* Right Pill: Search + Sound + Theme */}
        <div className="inline-flex h-11 items-center gap-1 rounded-full border border-[var(--border)] bg-[var(--pill-bg)] px-1.5 backdrop-blur-xl">
          <button
            type="button"
            onClick={() => {
              playSound("tick");
              onSearch();
            }}
            aria-label="Search components"
            className="inline-flex h-8 items-center gap-2 rounded-full px-2.5 text-[12.5px] text-[var(--muted)] transition-colors hover:bg-white/8 hover:text-[var(--fg)]"
          >
            <Search size={14} />
            <span className="hidden sm:inline">Search</span>
            <kbd className="rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--muted)]">
              ⌘K
            </kbd>
          </button>

          <span className="h-3.5 w-px bg-[var(--border)]" aria-hidden="true" />

          <button
            type="button"
            onClick={toggleSound}
            aria-label={muted ? "Unmute UI sounds" : "Mute UI sounds"}
            title={muted ? "Unmute UI sounds" : "Mute UI sounds"}
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--muted)] transition-colors hover:bg-white/8 hover:text-[var(--fg)]"
          >
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>

          <button
            type="button"
            onClick={() => {
              playSound("clack");
              onTheme();
            }}
            aria-label="Toggle color theme"
            title="Toggle color theme"
            className="flex h-8 w-8 items-center justify-center rounded-full text-[var(--muted)] transition-colors hover:bg-white/8 hover:text-[var(--fg)]"
          >
            <Sun size={15} className="hidden [html[data-theme=dark]_&]:block" />
            <Moon size={15} className="block [html[data-theme=dark]_&]:hidden" />
          </button>
        </div>
      </header>

      {/* Framed RareUI Hero Section with GPU Spotlight & Kinetic Typography */}
      <SpotlightCard
        as="div"
        className="mt-4 rounded-[30px] px-6 py-16 text-center sm:px-12 sm:py-24"
      >
        {/* Subtle Bencho dot-matrix backdrop */}
        <div
          aria-hidden="true"
          className="dot-grid-bg pointer-events-none absolute inset-0 opacity-55 [mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_78%)]"
        />

        {/* Giant low-opacity RareUI 5-petal flower watermark */}
        <motion.div
          aria-hidden="true"
          animate={{ rotate: 360 }}
          transition={{ duration: 110, repeat: Infinity, ease: "linear" }}
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 opacity-[0.045]"
        >
          <RareFlower className="h-[420px] w-[420px] text-[var(--fg)] sm:h-[540px] sm:w-[540px]" />
        </motion.div>

        {/* Subtle dynamic accent ambient horizon glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 left-1/2 h-60 w-[560px] -translate-x-1/2 rounded-full blur-[95px]"
          style={{ background: "var(--accent-soft)" }}
        />

        <div className="relative z-10 mx-auto flex max-w-3xl flex-col items-center">
          {/* Top Scramble Badge Pill */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="inline-flex items-center gap-2.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-4 py-1.5 text-[11px] font-medium tracking-wider uppercase text-[var(--muted)]"
          >
            <span className="inline-flex items-center gap-1.5 text-[var(--accent)]">
              <Sparkles size={12} />
              <ScrambleText text="OPEN SOURCE" />
            </span>
            <span className="h-3 w-px bg-[var(--border)]" />
            <ScrambleText
              text={`${count} INTERACTIVE COMPONENTS`}
              className="text-[var(--fg-2)]"
            />
          </motion.div>

          {/* Ultra-Smooth Kinetic Masked Headline */}
          <h1 className="mt-7 text-balance text-4xl font-semibold tracking-[-0.045em] text-[var(--fg)] sm:text-6xl md:text-[72px] md:leading-[1.02]">
            <KineticText text="Tasteful Components," baseDelay={0.05} />
            <br />
            <KineticText text="Made to" baseDelay={0.16} />{" "}
            <motion.span
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: 0.28,
                duration: 0.6,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="inline-block font-['Instrument_Serif',Georgia,serif] font-normal italic tracking-[-0.02em] text-[var(--accent)]"
            >
              Stand Out.
            </motion.span>
          </h1>

          {/* Bencho Two-Tone Scannable Copy */}
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.34, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="mt-6 max-w-2xl text-pretty text-[15px] leading-relaxed text-[var(--muted)] sm:text-[17px]"
          >
            A free, tactile studio of{" "}
            <span className="font-medium text-[var(--fg)]">
              interactive React components
            </span>
            ,{" "}
            <span className="font-medium text-[var(--fg)]">
              live spring physics
            </span>
            , and{" "}
            <span className="font-medium text-[var(--fg)]">
              1-click AI prompts
            </span>{" "}
            built with Tailwind CSS 4 and Motion. Play with everything, customize
            live, and copy straight into any project.
          </motion.p>

          {/* Package Manager CLI Bar + Primary Quick Start CTA + Live Tour */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.42, duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            className="mt-9 flex w-full flex-col items-center justify-center gap-3 sm:w-auto sm:flex-row"
          >
            <div className="inline-flex h-12 w-full items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--canvas)] p-1.5 pl-2.5 sm:w-auto">
              <div className="hidden items-center gap-0.5 rounded-lg bg-[var(--surface-2)] p-0.5 sm:flex">
                {(["npm", "pnpm", "bun"] as const).map((pm) => (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => {
                      setPkgMgr(pm);
                      playSound("tick");
                    }}
                    className={`rounded-md px-2 py-1 font-mono text-[10.5px] font-medium transition-colors ${
                      pkgMgr === pm
                        ? "bg-[var(--surface-3)] text-[var(--fg)]"
                        : "text-[var(--muted)] hover:text-[var(--fg)]"
                    }`}
                  >
                    {pm}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={copyInstall}
                aria-label="Copy install command"
                className="group inline-flex min-w-0 flex-1 items-center justify-between gap-3 px-2 font-mono text-[12.5px] text-[var(--fg-2)] transition-colors hover:text-[var(--fg)]"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Terminal
                    size={13}
                    className="shrink-0 text-[var(--accent)]"
                  />
                  <span className="truncate">{installCmd}</span>
                </span>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-2)] text-[var(--muted)] transition-colors group-hover:text-[var(--fg)]">
                  {copied ? (
                    <Check size={13} className="text-[#34C759]" />
                  ) : (
                    <Copy size={13} />
                  )}
                </span>
              </button>
            </div>

            <motion.button
              type="button"
              whileHover={{ scale: 1.025 }}
              whileTap={{ scale: 0.96 }}
              transition={{ type: "spring", stiffness: 460, damping: 24 }}
              onClick={() => {
                playSound("pop");
                onLibrary();
              }}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-6 text-[14px] font-semibold text-[var(--accent-fg,#fff)] shadow-[0_0_32px_var(--accent-glow)] transition-opacity hover:opacity-95 sm:w-auto"
            >
              Quick Start
              <ArrowRight size={15} />
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                playSound("tick");
                onDemo();
              }}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] px-4 text-[13.5px] font-medium text-[var(--fg-2)] transition-colors hover:border-[var(--border-hi)] hover:text-[var(--fg)] sm:w-auto"
            >
              <Play
                size={13}
                fill="currentColor"
                className="text-[var(--accent)]"
              />
              Live Tour
            </motion.button>
          </motion.div>
        </div>
      </SpotlightCard>

      {/* Monochrome Craft Stack Strip */}
      <div className="mt-8 flex flex-col items-center gap-3 text-center">
        <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-[var(--muted-2)]">
          Built for designers, developers & AI builders
        </p>
        <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[12.5px] font-medium text-[var(--muted)]">
          {STACK_ITEMS.map((item) => (
            <span
              key={item}
              className="transition-colors hover:text-[var(--fg)]"
            >
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* Dual-Row Kinetic Component Collections Marquee */}
      <div className="mt-10">
        <ComponentMarquee
          groups={marqueeGroups}
          activeGroup={activeGroup}
          onSelect={onSelectGroup}
        />
      </div>

      {/* Expanded RareUI × Bencho Interactive Bento Showcase */}
      <section id="bento" aria-label="Featured showcase" className="mt-16 scroll-mt-24">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-[12px] text-[var(--accent)]">
              [INTERACTIVE BENTO]
            </span>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-[-0.035em] text-[var(--fg)] sm:text-4xl">
              Every card answers your touch
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              playSound("tick");
              onAll();
            }}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[var(--muted)] transition-colors hover:text-[var(--accent)]"
          >
            Explore all {count} components
            <ArrowUpRight size={15} />
          </button>
        </div>

        {/* Asymmetric RareUI Bento Grid + Next-Gen Playable Widgets */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* Top-Left 2x2 Large Tile: 3D Folder Component */}
          <SpotlightCard className="flex min-h-[380px] flex-col justify-between p-6 lg:col-span-7 lg:row-span-2 lg:min-h-[452px]">
            <div className="relative z-10 flex items-center justify-between">
              <span className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 font-mono text-[11px] text-[var(--muted)]">
                Display · 3D Spring
              </span>
              <div className="flex items-center gap-1.5">
                {(
                  [
                    { id: "orange", bg: "#F75001" },
                    { id: "blue", bg: "#1A73F2" },
                    { id: "black", bg: "#3f3f46" },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    aria-label={`Set folder color to ${c.id}`}
                    onClick={() => {
                      setFolderColor(c.id);
                      playSound("tick");
                    }}
                    className={`h-4 w-4 rounded-full transition-transform ${
                      folderColor === c.id
                        ? "scale-110 ring-2 ring-white/75 ring-offset-2 ring-offset-[var(--surface)]"
                        : "opacity-65 hover:opacity-100"
                    }`}
                    style={{ background: c.bg }}
                  />
                ))}
              </div>
            </div>

            <div className="relative z-10 my-auto flex items-center justify-center py-8">
              <Folder color={folderColor} size="lg" />
            </div>

            <div className="relative z-10 flex items-end justify-between">
              <div>
                <h3 className="text-[16px] font-semibold tracking-tight text-[var(--fg)]">
                  Folder component
                </h3>
                <p className="text-[13px] text-[var(--muted)]">
                  3D-tilted flap whose cards fan out on hover and lift open on
                  click.
                </p>
              </div>
              <ArrowUpRight
                size={18}
                className="text-[var(--accent)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </div>
          </SpotlightCard>

          {/* Top-Right Stacked 1: Duration Picker */}
          <SpotlightCard className="flex min-h-[218px] flex-col justify-between p-6 lg:col-span-5">
            <div className="relative z-10 my-auto flex items-center justify-center py-3">
              <DurationPicker />
            </div>
            <div className="relative z-10 flex items-end justify-between">
              <div>
                <h3 className="text-[15px] font-semibold tracking-tight text-[var(--fg)]">
                  Duration Picker
                </h3>
                <p className="text-[12.5px] text-[var(--muted)]">
                  Spring-snapped wheel with tactile audio ticks.
                </p>
              </div>
              <ArrowUpRight
                size={17}
                className="text-[var(--accent)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </div>
          </SpotlightCard>

          {/* Top-Right Stacked 2: WebGL Fluid Orb */}
          <SpotlightCard className="flex min-h-[218px] flex-col justify-between p-6 lg:col-span-5">
            <div className="relative z-10 flex items-center justify-between gap-4">
              <div className="flex flex-col gap-2.5">
                <span className="w-fit rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-0.5 font-mono text-[10.5px] text-[var(--muted)]">
                  AI Kit · WebGL
                </span>
                <div className="flex items-center gap-1.5">
                  {ORB_SWATCHES.map((s) => (
                    <button
                      key={s.hex}
                      type="button"
                      aria-label={`Change orb to ${s.name}`}
                      onClick={() => {
                        setOrbColor(s.hex);
                        playSound("glint");
                      }}
                      className={`h-4 w-4 rounded-full transition-transform ${
                        orbColor === s.hex
                          ? "scale-115 ring-2 ring-white/80 ring-offset-2 ring-offset-[var(--surface)]"
                          : "opacity-70 hover:opacity-100"
                      }`}
                      style={{ background: s.hex }}
                    />
                  ))}
                </div>
              </div>
              <FluidOrb color={orbColor} size={128} />
            </div>
            <div className="relative z-10 mt-3 flex items-end justify-between">
              <div>
                <h3 className="text-[15px] font-semibold tracking-tight text-[var(--fg)]">
                  Fluid Orb
                </h3>
                <p className="text-[12.5px] text-[var(--muted)]">
                  Real-time GLSL shader reacting to your pointer.
                </p>
              </div>
              <ArrowUpRight
                size={17}
                className="text-[var(--accent)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </div>
          </SpotlightCard>

          {/* Middle Row 1: Upgraded Gravity Letters (with Zero-G & Burst!) */}
          <SpotlightCard className="flex h-[276px] flex-col justify-between lg:col-span-4">
            <div className="relative z-10 flex-1 min-h-0">
              <GravityLetters />
            </div>
            <div className="relative z-10 flex items-end justify-between border-t border-[var(--border)] bg-[var(--surface)] px-5 py-3.5">
              <div>
                <h3 className="text-[15px] font-semibold tracking-tight text-[var(--fg)]">
                  Gravity Letters
                </h3>
                <p className="text-[12px] text-[var(--muted)]">
                  Click to drop, toggle 0G float, or burst.
                </p>
              </div>
              <ArrowUpRight
                size={17}
                className="text-[var(--accent)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </div>
          </SpotlightCard>

          {/* Middle Row 2: Bencho 6-Orb Interface Soundboard */}
          <SpotlightCard className="flex h-[276px] flex-col justify-between p-6 lg:col-span-4">
            <div className="relative z-10 my-auto flex items-center justify-center">
              <SoundOrbs />
            </div>
            <div className="relative z-10 flex items-end justify-between">
              <div>
                <h3 className="text-[15px] font-semibold tracking-tight text-[var(--fg)]">
                  Interface Soundboard
                </h3>
                <p className="text-[12px] text-[var(--muted)]">
                  Press any orb for live Web Audio synthesis.
                </p>
              </div>
              <span className="font-mono text-[10.5px] text-[var(--accent)]">
                [6 SFX]
              </span>
            </div>
          </SpotlightCard>

          {/* Middle Row 3: RareUI Metallic Foil Scratch Card */}
          <SpotlightCard className="flex h-[276px] flex-col justify-between p-5 lg:col-span-4">
            <div className="relative z-10 flex-1 min-h-0">
              <ScratchCard className="h-full" />
            </div>
            <div className="relative z-10 mt-3 flex items-end justify-between">
              <div>
                <h3 className="text-[15px] font-semibold tracking-tight text-[var(--fg)]">
                  Scratch Card
                </h3>
                <p className="text-[12px] text-[var(--muted)]">
                  Brushed metallic foil canvas reveal.
                </p>
              </div>
              <span className="font-mono text-[10.5px] text-[var(--accent)]">
                [NEW]
              </span>
            </div>
          </SpotlightCard>

          {/* Bottom Row Left: Interactive Draggable Swipe Deck */}
          <SpotlightCard className="flex min-h-[300px] flex-col justify-between p-6 lg:col-span-7">
            <div className="relative z-10 flex items-center justify-between">
              <span className="rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-2.5 py-1 font-mono text-[11px] text-[var(--muted)]">
                Gesture · Drag & Flick
              </span>
              <span className="font-mono text-[11px] text-[var(--muted)]">
                Drag left or right
              </span>
            </div>
            <div className="relative z-10 my-auto py-4">
              <SwipeDeck />
            </div>
            <div className="relative z-10 flex items-end justify-between">
              <div>
                <h3 className="text-[15px] font-semibold tracking-tight text-[var(--fg)]">
                  Swipe Card Deck
                </h3>
                <p className="text-[12.5px] text-[var(--muted)]">
                  Velocity-driven throw physics with infinite spring recycle.
                </p>
              </div>
              <ArrowUpRight
                size={17}
                className="text-[var(--accent)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
              />
            </div>
          </SpotlightCard>

          {/* Bottom Row Right: Iconic RareUI Full-Bleed Accent CTA Card */}
          <motion.button
            type="button"
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.985 }}
            transition={{ type: "spring", stiffness: 420, damping: 26 }}
            onClick={() => {
              playSound("sparkle");
              onAll();
            }}
            className="group relative flex min-h-[300px] flex-col justify-between overflow-hidden rounded-[26px] bg-[var(--accent)] p-7 text-left text-[var(--accent-fg,#fff)] shadow-[0_22px_54px_-14px_var(--accent-glow)] lg:col-span-5"
          >
            {/* Giant translucent RareUI flower watermark */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-16 -right-14 opacity-20 transition-transform duration-500 group-hover:rotate-12 group-hover:scale-105"
            >
              <RareFlower className="h-64 w-64 text-current" />
            </div>

            <div className="relative z-10 flex items-center justify-between">
              <span className="flex h-11 w-11 items-center justify-center rounded-full bg-white/20 backdrop-blur-sm transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                <ArrowUpRight size={22} />
              </span>
              <span className="rounded-full bg-black/20 px-3 py-1 font-mono text-[11.5px]">
                [{count}]
              </span>
            </div>

            <div className="relative z-10">
              <p className="font-mono text-[11px] uppercase tracking-widest opacity-80">
                Explore Full Studio
              </p>
              <h3 className="mt-2 text-3xl font-semibold leading-[1.08] tracking-[-0.035em]">
                View all {count}
                <br />
                components
              </h3>
              <p className="mt-2.5 text-[13px] opacity-85">
                Live previews, responsive studio & 1-click AI prompts.
              </p>
            </div>
          </motion.button>
        </div>
      </section>

      {/* Interactive Spring Physics Lab Section (Useful for Everyone!) */}
      <section
        id="physics-lab"
        aria-label="Spring Physics Lab"
        className="mt-16 scroll-mt-24"
      >
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="font-mono text-[12px] text-[var(--accent)]">
              [LIVE TOOL · MOTION LAB]
            </span>
            <h2 className="mt-1.5 text-2xl font-semibold tracking-[-0.035em] text-[var(--fg)] sm:text-4xl">
              Spring Physics Lab
            </h2>
          </div>
          <p className="max-w-md text-[13.5px] text-[var(--muted)]">
            Drag the puck, dial in exact spring curves, and copy production
            Motion configs in one click.
          </p>
        </div>

        <SpotlightCard className="p-5 sm:p-7">
          <div className="relative z-10">
            <SpringLab />
          </div>
        </SpotlightCard>
      </section>
    </div>
  );
}
