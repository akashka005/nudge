"use client";
import { useState, useId } from "react";

export default function SearchAutocomplete({
  cities = ["Lisbon", "London", "Paris", "Madrid", "Oslo", "Kyoto"],
}: { cities?: string[] } = {}) {
  const [s, setS] = useState("");
  const id = useId();
  return (
    <label className="relative w-[90%] max-w-[270px] text-sm text-zinc-900">
      Destination
      <input
        className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500 mt-2"
        type="search"
        list={id}
        placeholder="Search cities…"
        value={s}
        onChange={(e) => setS(e.target.value)}
      />
      <datalist id={id}>
        {cities.map((city) => (
          <option key={city} value={city} />
        ))}
      </datalist>
    </label>
  );
}
