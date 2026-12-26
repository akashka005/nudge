"use client";

import Image from "next/image";
import { motion, useAnimationControls, useReducedMotion } from "motion/react";
import spring from "../public/spring.webp";

export function Hero() {
  const controls = useAnimationControls();
  const reduce = useReducedMotion();
  function nudge() {
    if (reduce) {
      controls.start({ opacity: [0.7, 1], transition: { duration: 0.2 } });
      return;
    }
    controls.start({
      scaleX: [1, 0.65, 1.19, 0.9, 1.05, 0.98, 1],
      scaleY: [1, 1.13, 0.9, 1.05, 0.97, 1.01, 1],
      rotate: [0, 5, -8, 4, -2, 1, 0],
      x: [0, -15, 21, -9, 4, -2, 0],
      y: [0, 10, -20, 6, -5, 1, 0],
      transition: {
        duration: 0.96,
        ease: "easeInOut",
        times: [0, 0.16, 0.35, 0.53, 0.7, 0.86, 1],
      },
    });
  }
  return (
    <section className="hero">
      <div className="hero-text">
        <h1>
          Components that
          <br />
          <em>
            feel alive<span>.</span>
          </em>
        </h1>
        <p>
          Interactive React components built with Tailwind CSS and Motion. Copy,
          paste, and make them yours.
        </p>
      </div>
      <div className="scene">
        <div className="ground" />
        <motion.button
          type="button"
          onClick={nudge}
          aria-label="Nudge the spring"
          className="coil"
          whileHover={reduce ? {} : { rotate: -4, y: -5 }}
          whileTap={reduce ? {} : { scale: 0.93 }}
        >
          <motion.span className="block" animate={controls}>
            <Image src={spring} alt="" draggable={false} unoptimized preload />
          </motion.span>
        </motion.button>
        <div className="annotation" aria-hidden="true">
          <svg viewBox="0 0 55 39" fill="none">
            <path
              d="M53 31Q21 43 6 5M3 20L6 4L20 12"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          nudge me!
        </div>
      </div>
    </section>
  );
}
