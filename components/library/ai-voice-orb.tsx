"use client";
import { useState, useEffect, useRef } from "react";
import { motion } from "motion/react";

export default function AiVoiceOrb() {
  const [s, setS] = useState("");
  const [score, setScore] = useState(62);
  const inp = useRef<HTMLInputElement>(null),
    audio = useRef<HTMLAudioElement>(null),
    ac = useRef<AudioContext | null>(null);
  function listen() {
    if (!audio.current || ac.current) return;
    const ctx = (ac.current = new AudioContext());
    const analyser = ctx.createAnalyser();
    ctx.createMediaElementSource(audio.current).connect(analyser);
    analyser.connect(ctx.destination);
    const data = new Uint8Array(128);
    function sample() {
      if (ctx.state === "closed") return;
      analyser.getByteFrequencyData(data);
      setScore(data.reduce((x, y) => x + y, 0) / 256);
      requestAnimationFrame(sample);
    }
    sample();
  }
  useEffect(
    () => () => {
      if (s) URL.revokeObjectURL(s);
    },
    [s],
  );
  useEffect(
    () => () => {
      ac.current?.close();
    },
    [],
  );
  return (
    <div className="flex flex-col gap-2 items-center">
      <motion.span
        animate={{
          scale: 0.85 + score * 0.006,
          borderRadius: 42 + score * 0.08 + "%",
        }}
        className="bg-[radial-gradient(ellipse_at_70%_20%,#ffae73,transparent_45%),radial-gradient(ellipse_at_20%_90%,#3730a3,transparent_55%),linear-gradient(45deg,#c7d2fe,#ec4899)] size-28 rounded-full shadow-[0_0_34px_#b75ef4]"
      />
      <button
        type="button"
        className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200 mt-3"
        onClick={() => inp.current?.click()}
      >
        Choose audio
      </button>
      <input
        ref={inp}
        type="file"
        accept="audio/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            setS(URL.createObjectURL(f));
          }
        }}
      />
      {s && (
        <audio
          className="h-9 w-52"
          ref={audio}
          src={s}
          controls
          onPlay={listen}
        />
      )}
    </div>
  );
}
