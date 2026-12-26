"use client";
import { useState, useEffect } from "react";

export default function ScrambleText({
  text = "DECODE",
}: { text?: string } = {}) {
  const [n, setN] = useState(0);
  const [s, setS] = useState("");
  useEffect(() => {
    let i = 0;
    const t = setInterval(() => {
      setS(
        [...text]
          .map((x, j) =>
            j < i
              ? x
              : String.fromCharCode(65 + Math.floor(Math.random() * 26)),
          )
          .join(""),
      );
      if (++i > text.length) clearInterval(t);
    }, 60);
    return () => clearInterval(t);
  }, [n, text]);
  return (
    <button
      type="button"
      className="font-mono text-3xl text-green-300"
      aria-label={text}
      onPointerEnter={() => setN(n + 1)}
      onClick={() => setN(n + 1)}
    >
      {s || text}
    </button>
  );
}
