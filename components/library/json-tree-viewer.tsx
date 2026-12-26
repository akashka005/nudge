"use client";
function Branch({ name, value }: { name: string; value: unknown }) {
  return value && typeof value === "object" ? (
    <details open={name === "root"} className="ml-3">
      <summary className="cursor-pointer">{name}</summary>
      {Object.entries(value).map(([k, v]) => (
        <Branch key={k} name={k} value={v} />
      ))}
    </details>
  ) : (
    <p className="ml-3">
      {name}: {JSON.stringify(value)}
    </p>
  );
}
export default function JsonTreeViewer({
  value = { name: "Nudge", tags: ["ui", "react"], config: { active: true } },
}: { value?: unknown } = {}) {
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] max-h-48 overflow-auto font-mono text-xs">
      <Branch name="root" value={value} />
    </div>
  );
}
