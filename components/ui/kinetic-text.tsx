"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";

const SCRAMBLE_GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789✦/#";

export interface KineticTextProps {
  text?: string;
  children?: string;
  className?: string;
  wordClassName?: string;
  baseDelay?: number;
  stagger?: number;
  duration?: number;
  as?: "span" | "p" | "h1" | "h2" | "h3" | "div";
}

export function KineticText({
  text,
  children,
  className = "",
  wordClassName = "",
  baseDelay = 0,
  stagger = 0.045,
  duration = 0.56,
  as = "span",
}: KineticTextProps) {
  const content = text ?? children ?? "";
  const words = content.trim().split(/\s+/).filter(Boolean);
  const Tag = as;

  return (
    <Tag className={className}>
      <span className="sr-only">{content}</span>
      <span aria-hidden="true">
        {words.map((word, i) => (
          <span key={`${word}-${i}`}>
            <span className="inline-block overflow-hidden align-bottom pb-[0.1em] -mb-[0.1em]">
              <motion.span
                initial={{ y: "110%", opacity: 0 }}
                animate={{ y: "0%", opacity: 1 }}
                transition={{
                  duration,
                  delay: baseDelay + i * stagger,
                  ease: [0.22, 1, 0.36, 1],
                }}
                className={`inline-block ${wordClassName}`}
              >
                {word}
              </motion.span>
            </span>
            {i < words.length - 1 ? " " : null}
          </span>
        ))}
      </span>
    </Tag>
  );
}

export interface ScrambleTextProps {
  text?: string;
  children?: string;
  className?: string;
  speed?: number;
}

export function ScrambleText({
  text,
  children,
  className = "",
  speed = 28,
}: ScrambleTextProps) {
  const source = text ?? children ?? "";
  const [scrambled, setScrambled] = useState<string | null>(null);
  const intervalRef = useRef<number | null>(null);

  const stopScramble = useCallback(() => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopScramble();
    };
  }, [stopScramble]);

  const startScramble = useCallback(() => {
    if (!source) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    stopScramble();
    let iteration = 0;

    intervalRef.current = window.setInterval(() => {
      let next = "";
      const revealedCount = Math.floor(iteration);

      for (let i = 0; i < source.length; i++) {
        const ch = source[i];
        if (ch === " " || i < revealedCount) {
          next += ch;
        } else {
          const glyphIndex = Math.floor(
            Math.random() * SCRAMBLE_GLYPHS.length,
          );
          next += SCRAMBLE_GLYPHS[glyphIndex];
        }
      }

      setScrambled(next);
      iteration += 0.45;

      if (iteration >= source.length) {
        stopScramble();
        setScrambled(null);
      }
    }, speed);
  }, [source, speed, stopScramble]);

  const display = scrambled ?? source;

  return (
    <span
      onMouseEnter={startScramble}
      className={`relative inline-block font-mono tabular-nums whitespace-pre ${className}`}
    >
      {/* Invisible original text locks width/height for zero layout shift */}
      <span className="invisible select-none" aria-hidden="true">
        {source}
      </span>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre"
      >
        {display}
      </span>
      <span className="sr-only">{source}</span>
    </span>
  );
}
