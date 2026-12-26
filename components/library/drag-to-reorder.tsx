"use client";
import { useState } from "react";
import { Reorder } from "motion/react";
import { GripVertical as IGripVertical } from "lucide-react";

export default function DragToReorder() {
  const [list, setList] = useState(["Design", "Build", "Ship"]);

  return (
    <Reorder.Group
      axis="y"
      values={list}
      onReorder={setList}
      className="relative w-[90%] max-w-[270px] text-sm text-zinc-900 flex flex-col gap-2"
    >
      {list.map((x) => (
        <Reorder.Item
          key={x}
          value={x}
          className="flex items-center justify-between gap-2 cursor-grab touch-none rounded-xl bg-white p-3 shadow-sm"
        >
          {x}
          <IGripVertical size={16} />
        </Reorder.Item>
      ))}
    </Reorder.Group>
  );
}
