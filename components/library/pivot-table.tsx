"use client";
import { useState } from "react";

export default function PivotTable() {
  const [open, setOpen] = useState(false);
  const data = [
      ["EU", "Pro", 20, 42],
      ["US", "Pro", 14, 25],
      ["EU", "Free", 10, 8],
      ["US", "Free", 15, 14],
    ],
    col = open ? 1 : 0,
    keys = [...new Set(data.map((r) => r[col]))];
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <button
        type="button"
        className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs text-zinc-800 hover:bg-zinc-200 mb-2"
        onClick={() => setOpen(!open)}
      >
        Group by {open ? "product" : "region"} ⇄
      </button>
      <table className="w-full">
        <thead>
          <tr>
            <th>Sales</th>
            <th>Q1</th>
            <th>Q2</th>
          </tr>
        </thead>
        <tbody>
          {keys.map((x) => (
            <tr key={x}>
              <td>{x}</td>
              {[2, 3].map((i) => (
                <td key={i}>
                  {data
                    .filter((row) => row[col] === x)
                    .reduce((sum, row) => sum + Number(row[i]), 0)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
