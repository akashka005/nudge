"use client";
import { useState } from "react";

export default function ScrollStack() {
  const [n, setN] = useState(0);

  return (
    <div
      tabIndex={0}
      aria-label="Scroll preview"
      className="relative h-[210px] w-full overflow-hidden rounded-2xl text-sm overflow-y-auto! overscroll-contain"
      onScroll={(e) =>
        setN(
          e.currentTarget.scrollTop /
            Math.max(
              1,
              e.currentTarget.scrollHeight - e.currentTarget.clientHeight,
            ),
        )
      }
    >
      <div className="relative h-[740px]">
        <div className="sticky top-0 h-[210px] overflow-hidden">
          {["Define", "Design", "Ship"].map((x, i) => (
            <div
              key={x}
              className="absolute inset-x-6 h-36 rounded-xl p-5 text-xl text-white shadow-xl"
              style={{
                background: ["#13131a", "#8054d4", "#ff5613"][i],
                top: 10 + i * 22 + Math.max(0, i * 210 - n * 440),
              }}
            >
              {x}
            </div>
          ))}
          <span className="absolute right-3 bottom-3 rounded-full bg-black/55 px-3 py-1 text-xs text-white">
            Scroll ↓
          </span>
        </div>
      </div>
    </div>
  );
}
