"use client";

import { useEffect, useRef, useState } from "react";

/** Liczba odliczająca w górę do wartości. Bez ruchu przy prefers-reduced-motion. */
export function CountUp({
  value,
  durationMs = 800,
  from = 0,
  notBefore = 0,
}: {
  value: number;
  durationMs?: number;
  /** Wartość na starcie. Równa `value` oznacza brak animacji przy pierwszym pokazaniu. */
  from?: number;
  /** Najwcześniejszy start odliczania (performance.now). Pomijany przy prefers-reduced-motion. */
  notBefore?: number;
}) {
  const [display, setDisplay] = useState(from);
  const shown = useRef(display);

  useEffect(() => {
    const start = shown.current;
    if (start === value) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const startAt = Math.max(performance.now(), notBefore);
    const step = (now: number) => {
      const t = reduce || durationMs <= 0 ? 1 : Math.min(1, Math.max(0, (now - startAt) / durationMs));
      const eased = 1 - Math.pow(1 - t, 3);
      const v = Math.round(start + (value - start) * eased);
      shown.current = v;
      setDisplay(v);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, durationMs, notBefore]);

  return <span className="tabular-nums">{display}</span>;
}
