"use client";

import { useEffect, useRef, useState } from "react";

/** Liczba odliczająca w górę do wartości. Bez ruchu przy prefers-reduced-motion. */
export function CountUp({
  value,
  durationMs = 800,
  animateInitial = true,
}: {
  value: number;
  durationMs?: number;
  animateInitial?: boolean;
}) {
  const [display, setDisplay] = useState(animateInitial ? 0 : value);
  const shown = useRef(display);

  useEffect(() => {
    const from = shown.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const startAt = performance.now();
    const step = (now: number) => {
      const t = reduce || durationMs <= 0 ? 1 : Math.min(1, (now - startAt) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      const v = Math.round(from + (value - from) * eased);
      shown.current = v;
      setDisplay(v);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, durationMs]);

  return <span className="tabular-nums">{display}</span>;
}
