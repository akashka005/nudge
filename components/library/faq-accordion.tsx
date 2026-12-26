"use client";
import { useId } from "react";

export default function FaqAccordion({
  questions = [
    ["How do I start?", "Copy the component source."],
    ["Can I customize it?", "Edit the Tailwind classes."],
    ["What powers it?", "React and Motion."],
  ],
}: { questions?: string[][] } = {}) {
  const id = useId();
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001] flex flex-col gap-2 max-h-48 overflow-auto">
      {questions.map(([q, answer]) => (
        <details key={q} name={id} className="border-b border-zinc-100 py-2">
          <summary className="cursor-pointer">{q}</summary>
          <p className="text-xs font-normal text-zinc-500 mt-2">{answer}</p>
        </details>
      ))}
    </div>
  );
}
