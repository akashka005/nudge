"use client";

import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";

export default function RippleOrb() {
  const [pulse, setPulse] = useState(0);
  const reduce = useReducedMotion();
  return (
    <button
      type="button"
      aria-label="Pulse orb"
      className="relative size-36 cursor-pointer rounded-full"
      onClick={() => setPulse((p) => p + 1)}
    >
      {pulse > 0 && !reduce && (
        <motion.span
          key={pulse}
          className="absolute inset-0 rounded-full border border-indigo-300"
          initial={{ opacity: 0.85, scale: 0.96 }}
          animate={{ opacity: 0, scale: 1.9 }}
          transition={{ duration: 0.8 }}
        />
      )}
      <motion.span
        animate={{ rotate: pulse * 145 }}
        whileTap={{ scale: 0.87 }}
        transition={{ type: "spring", stiffness: 88, damping: 12 }}
        className="absolute inset-0 rounded-full shadow-[inset_-4px_6px_12px_#ffffff99,0_0_48px_#845bff70]"
        style={{
          background:
            "radial-gradient(at 25% 10%,#fff,transparent 30%),radial-gradient(at 30% 70%,#64faff,transparent 42%),radial-gradient(at 85% 20%,#ffbcf5,transparent 50%),radial-gradient(at 60% 80%,#18087a,transparent 45%),#7449ff",
        }}
      />
    </button>
  );
}
