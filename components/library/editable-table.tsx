"use client";
import { useState } from "react";

export default function EditableTable() {
  const [cells, setCells] = useState([
    ["Prints", "16"],
    ["Books", "42"],
    ["Pens", "29"],
  ]);
  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <table className="w-full table-fixed">
        <thead>
          <tr>
            <th>Item</th>
            <th>Qty</th>
          </tr>
        </thead>
        <tbody>
          {cells.map((row, i) => (
            <tr key={i}>
              {row.map((v, j) => (
                <td key={j}>
                  <input
                    className="block w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 outline-orange-500 placeholder:text-zinc-500 px-2!"
                    aria-label={"Cell " + i + "," + j}
                    value={v}
                    onChange={(e) =>
                      setCells(
                        cells.map((r, k) =>
                          k === i
                            ? r.map((x, l) => (l === j ? e.target.value : x))
                            : r,
                        ),
                      )
                    }
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
