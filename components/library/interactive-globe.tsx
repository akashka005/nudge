"use client";
import { useState, useMemo } from "react";
const continents = [
  [
    [-169, 68],
    [-140, 72],
    [-70, 70],
    [-54, 50],
    [-80, 30],
    [-84, 9],
    [-110, 20],
    [-129, 52],
  ],
  [
    [-82, 10],
    [-48, 1],
    [-35, -8],
    [-68, -55],
    [-77, -12],
  ],
  [
    [-18, 16],
    [0, 36],
    [34, 31],
    [50, 10],
    [34, -28],
    [19, -35],
    [10, -3],
    [-10, 4],
  ],
  [
    [-11, 36],
    [10, 60],
    [45, 72],
    [135, 72],
    [177, 61],
    [120, 30],
    [104, 3],
    [90, 25],
    [77, 7],
    [50, 32],
    [25, 42],
  ],
  [
    [112, -22],
    [145, -10],
    [154, -31],
    [132, -39],
    [114, -33],
  ],
  [
    [-70, 80],
    [-18, 82],
    [-45, 60],
  ],
];
export default function InteractiveGlobe() {
  const [n, setN] = useState(0);
  const dots = useMemo(() => {
    const result: number[][] = [];
    for (const poly of continents) {
      for (let x = -180; x < 180; x += 3)
        for (let y = -60; y < 84; y += 3) {
          let inside = false;
          poly.forEach(([a, b], i) => {
            const [c, d] = poly[(i + 1) % poly.length];
            if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a)
              inside = !inside;
          });
          if (inside) result.push([x, y]);
        }
    }
    return result;
  }, []);
  return (
    <svg
      viewBox="-105 -105 210 210"
      className="size-48 cursor-grab touch-none rounded-full bg-sky-950"
      role="img"
      aria-label="Drag to rotate the globe"
      onPointerDown={(e) => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={(e) => {
        if (e.buttons) setN(n + e.movementX * 1.5);
      }}
    >
      <circle r="99" fill="none" stroke="#659fff" />
      {Array.from({ length: 13 }, (_, i) => (
        <ellipse
          key={i}
          rx={Math.abs(99 * Math.cos(i * 0.25 + n * 0.017))}
          ry="99"
          fill="none"
          stroke="#477392"
          strokeWidth=".45"
        />
      ))}
      {dots.map(([lng, lat], i) => {
        const a = ((lng + n) * Math.PI) / 180,
          b = (lat * Math.PI) / 180;
        return Math.cos(a) > 0 ? (
          <circle
            key={i}
            cx={98 * Math.sin(a) * Math.cos(b)}
            cy={-98 * Math.sin(b)}
            r="1.8"
            fill="#acf4df"
          />
        ) : null;
      })}
    </svg>
  );
}
