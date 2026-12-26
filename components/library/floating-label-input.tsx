"use client";

export default function FloatingLabelInput() {
  return (
    <label className="relative w-[90%] max-w-[270px] text-sm text-zinc-900">
      <input
        className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500 peer pt-6!"
        placeholder=" "
        type="email"
        name="email"
      />
      <span className="pointer-events-none absolute top-1.5 left-3 text-xs text-zinc-500 transition-all peer-placeholder-shown:top-4 peer-placeholder-shown:text-sm peer-focus:top-1.5 peer-focus:text-xs">
        Email address
      </span>
    </label>
  );
}
