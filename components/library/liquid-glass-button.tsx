"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Sparkles as ISparkles } from "lucide-react";

export default function LiquidGlassButton() {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm bg-[radial-gradient(ellipse_at_70%_20%,#ffae73,transparent_45%),radial-gradient(ellipse_at_20%_90%,#3730a3,transparent_55%),linear-gradient(45deg,#c7d2fe,#ec4899)] grid place-items-center">
      <motion.button
        type="button"
        whileTap={{ scale: 0.91 }}
        onClick={() => setOpen(!open)}
        className="rounded-2xl border border-white/40 bg-white/20 p-4 text-white shadow-lg backdrop-blur-md flex items-center gap-2 rounded-full! px-7! font-medium shadow-[inset_0_-2px_5px_#fff5,inset_0_2px_3px_#fff9,0_8px_32px_#26134844]"
      >
        <ISparkles size={17} />
        {open ? "Discovered" : "Explore"}
      </motion.button>
    </div>
  );
}
