"use client";

export default function TestimonialWall() {
  return (
    <div className="relative w-[90%] max-w-[270px] text-sm text-zinc-900 flex flex-col gap-2 h-48 overflow-y-auto">
      {[
        "The details make it feel alive.",
        "Our prototype came together in hours.",
        "The motion feels just right.",
      ].map((x, i) => (
        <blockquote className="rounded-xl bg-white p-3 text-xs" key={i}>
          “{x}”
          <cite className="mt-1 block">— {["Mira", "Kai", "Alma"][i]}</cite>
        </blockquote>
      ))}
    </div>
  );
}
