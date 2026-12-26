"use client";

export default function EditorialFooter({
  links = [
    ["Home", "#top"],
    ["Library", "#components"],
    ["React", "https://react.dev"],
    ["Motion", "https://motion.dev"],
  ],
}: { links?: string[][] } = {}) {
  return (
    <div
      role="contentinfo"
      className="relative w-[90%] max-w-[270px] text-sm text-zinc-900"
    >
      <h2 className="mb-5 font-serif text-5xl italic">Studio.</h2>
      <div className="grid grid-cols-2 gap-3 text-xs">
        {links.map(([x, url]) => (
          <a key={x} href={url}>
            {x} ↗
          </a>
        ))}
      </div>
    </div>
  );
}
