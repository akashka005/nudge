"use client";
import { useState } from "react";

export default function KanbanBoard() {
  const tasks = ["Write copy", "Review UI", "Publish"];
  const [list, setList] = useState(["Write copy"]);
  function move(id: string, i: number) {
    setList(i ? [...new Set([...list, id])] : list.filter((x) => x !== id));
  }
  return (
    <div className="relative w-[90%] max-w-[270px] text-sm text-zinc-900 grid grid-cols-2 gap-2">
      {["To do", "Done"].map((x, i) => (
        <section
          key={x}
          className="flex flex-col gap-2 min-h-36 rounded-xl bg-zinc-200 p-2 text-xs"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            const id = e.dataTransfer.getData("text/plain");
            if (tasks.includes(id)) move(id, i);
          }}
        >
          <b>{x}</b>
          {tasks
            .filter((t) => +list.includes(t) === i)
            .map((t) => (
              <button
                type="button"
                draggable
                onDragStart={(e) => e.dataTransfer.setData("text/plain", t)}
                onClick={() => move(t, 1 - i)}
                className="rounded-lg bg-white p-2 shadow-xs"
                key={t}
              >
                {t}
              </button>
            ))}
        </section>
      ))}
    </div>
  );
}
