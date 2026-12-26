"use client";
import { useState, useRef } from "react";

export default function CodeEditor() {
  const pre = useRef<HTMLPreElement>(null);
  const [code, setCode] = useState("function add(a,b) {\n  return a+b;\n}");
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] bg-zinc-950 p-4 text-left text-sm text-zinc-50 shadow-xl">
      <div className="relative h-32 overflow-hidden font-mono text-xs">
        <pre
          ref={pre}
          className="absolute inset-0 overflow-hidden whitespace-pre-wrap wrap-anywhere"
        >
          {code
            .split(
              /(\b(?:function|const|let|return|true|false|export|import)\b|\d+|"[^"]*")/g,
            )
            .map((t, i) => (
              <span key={i} style={{ color: i % 2 ? "#fca177" : "#eee" }}>
                {t}
              </span>
            ))}
          {"\n"}
        </pre>
        <textarea
          spellCheck={false}
          aria-label="Code"
          className="absolute inset-0 size-full resize-none overflow-auto whitespace-pre-wrap text-transparent caret-white outline-none"
          value={code}
          onScroll={(e) => {
            if (pre.current) pre.current.scrollTop = e.currentTarget.scrollTop;
          }}
          onChange={(e) => setCode(e.target.value)}
        />
      </div>
    </div>
  );
}
