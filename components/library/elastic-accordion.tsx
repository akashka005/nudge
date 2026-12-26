"use client";
import { useState } from "react";
import { motion } from "motion/react";

export default function ElasticAccordion() {
  const [n, setN] = useState(0);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      {["Design", "Engineering", "Motion"].map((x, i) => (
        <div key={x}>
          <button
            type="button"
            className="flex items-center justify-between gap-2 w-full"
            onClick={() => setN(i === n ? -1 : i)}
            aria-expanded={n === i}
          >
            {x} {n === i ? "−" : "+"}
          </button>
          <motion.div
            className="overflow-hidden"
            animate={{ height: n === i ? "auto" : 0 }}
            transition={{ type: "spring", bounce: 0.35 }}
          >
            <p className="text-xs font-normal text-zinc-500 py-2">
              {
                ["Type and color", "Components and APIs", "Timing and easing"][
                  i
                ]
              }
            </p>
          </motion.div>
        </div>
      ))}
    </div>
  );
}
