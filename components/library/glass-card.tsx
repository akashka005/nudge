"use client";
import { useState } from "react";
import { CloudSun as ICloudSun } from "lucide-react";

export default function GlassCard() {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm bg-[radial-gradient(ellipse_at_70%_20%,#ffae73,transparent_45%),radial-gradient(ellipse_at_20%_90%,#3730a3,transparent_55%),linear-gradient(45deg,#c7d2fe,#ec4899)] grid place-items-center">
      <div className="rounded-2xl border border-white/40 bg-white/20 p-4 text-white shadow-lg backdrop-blur-md w-56">
        <div className="flex items-center justify-between gap-2">
          <ICloudSun size={32} />
          Lisbon
        </div>
        <div className="flex items-center justify-between gap-2 mt-5">
          <b className="text-4xl">{open ? "75°" : "24°"}</b>
          <button
            type="button"
            className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200"
            onClick={() => setOpen(!open)}
          >
            {open ? "°F" : "°C"}
          </button>
        </div>
        Partly cloudy
      </div>
    </div>
  );
}
