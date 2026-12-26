"use client";

export default function FeatureBentoGrid() {
  return (
    <div className="relative w-[90%] max-w-[270px] text-sm text-zinc-900 grid grid-cols-2 gap-2">
      {["Sync everywhere", "Offline", "Fast"].map((x, i) => (
        <div
          key={x}
          className="rounded-2xl bg-white p-3 text-xs first:col-span-2 first:bg-black first:text-white"
        >
          <span className="block text-lg">{["☁", "◉", "↗"][i]}</span>
          {x}
        </div>
      ))}
    </div>
  );
}
