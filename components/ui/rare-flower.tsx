"use client";

/**
 * Original Nudge kinetic geometric brand mark (interlocked dual-arc prism).
 * Exported as RareFlower for drop-in compatibility across existing imports.
 */
export function RareFlower({
  className = "w-5 h-5",
  color = "currentColor",
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Outer precision squircle ring */}
      <rect
        x="6"
        y="6"
        width="52"
        height="52"
        rx="16"
        stroke={color}
        strokeWidth="5.5"
      />
      {/* Interlocked kinetic 'N' wave ribbon */}
      <path
        d="M20 43V22.5C20 20.5 22.4 19.5 23.8 20.9L40.2 43.1C41.6 44.5 44 43.5 44 41.5V21"
        stroke={color}
        strokeWidth="5.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Kinetic spark dot */}
      <circle cx="44" cy="21" r="3.5" fill={color} />
    </svg>
  );
}
