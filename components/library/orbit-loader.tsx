"use client";

export default function OrbitLoader() {
  return (
    <div
      role="status"
      aria-label="Loading"
      className="relative size-24 animate-spin rounded-full border border-white/20"
    >
      {[0, 120, 240].map((r) => (
        <span
          key={r}
          className="absolute inset-0"
          style={{ transform: "rotate(" + r + "deg)" }}
        >
          <span className="absolute -top-2 left-10 size-4 rounded-full bg-indigo-300 shadow-[0_0_18px_#a69bff]" />
        </span>
      ))}
    </div>
  );
}
