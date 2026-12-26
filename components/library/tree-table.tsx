"use client";
import { useState } from "react";

export default function TreeTable() {
  const [n, setN] = useState(0);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <table className="w-full">
        {["Product", "Design"].map((v, i) => (
          <tbody key={v}>
            <tr>
              <th>
                <button type="button" onClick={() => setN(n === i ? -1 : i)}>
                  {n === i ? "−" : "+"} {v}
                </button>
              </th>
              <td>12</td>
            </tr>
            {n === i &&
              ["Active", "Closed"].map((x, j) => (
                <tr key={x}>
                  <td className="pl-5">↳ {x}</td>
                  <td>{[9, 3][j]}</td>
                </tr>
              ))}
          </tbody>
        ))}
      </table>
    </div>
  );
}
