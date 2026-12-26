"use client";
import { useState } from "react";

export default function ColorPicker() {
  const [n, setN] = useState(0);
  const [s, setS] = useState("#ff5716");
  const rgb = [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const [r, g, b] = rgb.map((x) => x / 255),
    max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    d = max - min,
    l = (max + min) / 2,
    sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0,
    h = d
      ? (360 +
          60 *
            (max === r
              ? (g - b) / d
              : max === g
                ? 2 + (b - r) / d
                : 4 + (r - g) / d)) %
        360
      : 0;
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2">
      <input
        aria-label="Color"
        type="color"
        value={s}
        onChange={(e) => setS(e.target.value)}
        className="h-20 w-full cursor-pointer"
      />
      <select
        aria-label="Format"
        value={n}
        onChange={(e) => setN(+e.target.value)}
      >
        {["HEX", "RGB", "HSL"].map((x, i) => (
          <option key={x} value={i}>
            {x}
          </option>
        ))}
      </select>
      <output className="font-mono text-xs select-all">
        {
          [
            s,
            "rgb(" + rgb.join(", ") + ")",
            "hsl(" +
              Math.round(h) +
              " " +
              Math.round(sat * 100) +
              "% " +
              Math.round(l * 100) +
              "%)",
          ][n]
        }
      </output>
    </div>
  );
}
