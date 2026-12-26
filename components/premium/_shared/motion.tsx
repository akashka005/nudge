"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { useReducedMotion } from "motion/react";
import { AlertCircle, Inbox, RotateCcw } from "lucide-react";

/** Interruptible, tactile spring curves shared across all 50 Nudge Pro components. */
export const PRO_SPRING = {
  type: "spring" as const,
  stiffness: 420,
  damping: 32,
  mass: 0.85,
};

export const FLUID_SPRING = {
  type: "spring" as const,
  stiffness: 260,
  damping: 26,
  mass: 1,
};

export const SNAPPY_SPRING = {
  type: "spring" as const,
  stiffness: 540,
  damping: 34,
  mass: 0.72,
};

export const EASE_FLUID = [0.22, 1, 0.36, 1] as const;

/** Safe reduced-motion helper returning instant transitions when preferred. */
export function useProMotion() {
  const reduced = Boolean(useReducedMotion());
  return {
    reduced,
    spring: reduced ? { duration: 0.01 } : PRO_SPRING,
    fluid: reduced ? { duration: 0.01 } : FLUID_SPRING,
    snappy: reduced ? { duration: 0.01 } : SNAPPY_SPRING,
  };
}

/** Pauses heavy canvas/WebGL loops automatically when scrolled out of view. */
export function useInViewActive<T extends Element>(
  ref: RefObject<T | null>,
  rootMargin = "120px",
): boolean {
  const [active, setActive] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) setActive(entry.isIntersecting);
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, rootMargin]);
  return active;
}

/** Controlled / uncontrolled state helper for reusable library components. */
export function useControllable<T>(
  controlled: T | undefined,
  defaultValue: T,
  onChange?: (next: T) => void,
): [T, (next: T | ((prev: T) => T)) => void] {
  const [internal, setInternal] = useState<T>(defaultValue);
  const isControlled = controlled !== undefined;
  const value = isControlled ? controlled : internal;
  const valueRef = useRef(value);
  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  const setValue = useCallback(
    (next: T | ((prev: T) => T)) => {
      const resolved =
        typeof next === "function"
          ? (next as (prev: T) => T)(valueRef.current)
          : next;
      if (!isControlled) setInternal(resolved);
      onChange?.(resolved);
    },
    [isControlled, onChange],
  );

  return [value, setValue];
}

/** Shared coherent surface primitives for loading / empty / error states. */
export function ProShell({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)] ${className}`}
    >
      {children}
    </div>
  );
}

export function ProStateView({
  kind,
  title,
  detail,
  onRetry,
}: {
  kind: "loading" | "empty" | "error";
  title: string;
  detail?: string;
  onRetry?: () => void;
}) {
  if (kind === "loading") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex min-h-[160px] flex-col justify-center gap-2.5 p-5"
      >
        <div className="h-3 w-1/3 animate-pulse rounded-full bg-[var(--surface-3)]" />
        <div className="h-8 w-full animate-pulse rounded-xl bg-[var(--surface-2)]" />
        <div className="h-8 w-5/6 animate-pulse rounded-xl bg-[var(--surface-2)]" />
        <span className="sr-only">{title}</span>
      </div>
    );
  }
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className="flex min-h-[160px] flex-col items-center justify-center gap-2 p-5 text-center"
    >
      <div
        className={`flex h-9 w-9 items-center justify-center rounded-xl border ${
          kind === "error"
            ? "border-red-500/30 bg-red-500/10 text-red-400"
            : "border-[var(--border)] bg-[var(--surface-2)] text-[var(--muted)]"
        }`}
      >
        {kind === "error" ? <AlertCircle size={16} /> : <Inbox size={16} />}
      </div>
      <p className="text-[13px] font-semibold text-[var(--fg)]">{title}</p>
      {detail && (
        <p className="max-w-xs text-[11.5px] text-[var(--muted)]">{detail}</p>
      )}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-[var(--border)] bg-[var(--surface-2)] px-3 py-1 text-[11.5px] font-medium text-[var(--fg)] transition hover:border-[var(--border-hi)]"
        >
          <RotateCcw size={11} />
          Retry
        </button>
      )}
    </div>
  );
}
