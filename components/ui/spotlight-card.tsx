"use client";

import {
  useCallback,
  useRef,
  type HTMLAttributes,
  type PointerEvent,
  type ReactNode,
} from "react";

export interface SpotlightCardProps
  extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  children: ReactNode;
  className?: string;
  as?: "div" | "article";
}

export function SpotlightCard({
  children,
  className = "",
  as = "div",
  onPointerMove,
  ...rest
}: SpotlightCardProps) {
  const cardRef = useRef<HTMLElement | null>(null);

  const setNode = useCallback((node: HTMLElement | null) => {
    cardRef.current = node;
  }, []);

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLElement>) => {
      const el = cardRef.current;
      if (el) {
        const rect = el.getBoundingClientRect();
        el.style.setProperty("--mx", `${event.clientX - rect.left}px`);
        el.style.setProperty("--my", `${event.clientY - rect.top}px`);
      }
      onPointerMove?.(event);
    },
    [onPointerMove],
  );

  const sharedClassName = `group relative overflow-hidden rounded-[26px] border border-[var(--border)] bg-[var(--surface)] transition-colors duration-300 hover:border-[var(--border-hi)] ${className}`;

  const overlays = (
    <>
      {/* GPU radial spotlight glow driven by --mx / --my custom properties */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
        style={{
          background:
            "radial-gradient(380px circle at var(--mx, 50%) var(--my, 50%), var(--accent-soft), transparent 70%)",
        }}
      />
      {/* Subtle 1px pointer-following border sheen */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[26px] opacity-0 transition-opacity duration-300 group-hover:opacity-55"
        style={{
          padding: "1px",
          background:
            "radial-gradient(260px circle at var(--mx, 50%) var(--my, 50%), var(--accent), transparent 68%)",
          WebkitMask:
            "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
          WebkitMaskComposite: "xor",
          mask: "linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)",
          maskComposite: "exclude",
        }}
      />
    </>
  );

  if (as === "article") {
    return (
      <article
        ref={setNode}
        onPointerMove={handlePointerMove}
        className={sharedClassName}
        {...rest}
      >
        {overlays}
        {children}
      </article>
    );
  }

  return (
    <div
      ref={setNode}
      onPointerMove={handlePointerMove}
      className={sharedClassName}
      {...rest}
    >
      {overlays}
      {children}
    </div>
  );
}
