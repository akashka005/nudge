"use client";
import { useState } from "react";

export default function ComparisonTable() {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative w-[90%] max-w-[270px] rounded-[20px] border border-black/5 bg-white p-4 text-left text-[13px] leading-snug font-medium text-zinc-900 shadow-[0_4px_16px_-6px_#21212b22,0_1px_3px_#0001]">
      <table className="w-full">
        <thead>
          <tr>
            <th>Plan</th>
            <th>Free</th>
            <th>Pro</th>
          </tr>
        </thead>
        <tbody>
          {[
            ["Projects", "2", "∞"],
            ["Storage", "1GB", "1TB"],
            ["Search", "✓", "✓"],
            ["Support", "—", "✓"],
          ]
            .filter(([, x, y]) => !open || x !== y)
            .map((r) => (
              <tr key={r[0]}>
                {r.map((v, i) => (
                  <td key={i} className="py-1">
                    {v}
                  </td>
                ))}
              </tr>
            ))}
        </tbody>
      </table>
      <label>
        <input type="checkbox" checked={open} onChange={() => setOpen(!open)} />{" "}
        Differences only
      </label>
    </div>
  );
}
