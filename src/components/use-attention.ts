"use client";

import { useEffect, useRef, useState } from "react";
import { attentionNote } from "@/lib/content/attention";

/** Podpowiedź, gdy osoba utknęła albo wróciła z innej karty. Znika przy pierwszym ruchu w zadaniu. */
export function useAttention(active: boolean, started: boolean) {
  const [note, setNote] = useState<ReturnType<typeof attentionNote>>(null);
  const startedRef = useRef(started);
  useEffect(() => {
    startedRef.current = started;
  }, [started]);

  useEffect(() => {
    if (!active) return;
    let last = Date.now();
    let hiddenAt: number | null = null;
    const touch = () => {
      last = Date.now();
      setNote(null);
    };
    const visibility = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
        return;
      }
      const awayMs = hiddenAt === null ? null : Date.now() - hiddenAt;
      hiddenAt = null;
      last = Date.now();
      setNote(attentionNote({ idleMs: 0, awayMs, started: startedRef.current }));
    };
    const timer = setInterval(() => {
      if (document.hidden) return;
      const next = attentionNote({ idleMs: Date.now() - last, awayMs: null, started: startedRef.current });
      if (next) setNote(next);
    }, 5_000);
    const events = ["keydown", "pointerdown", "wheel", "touchmove"] as const;
    for (const e of events) window.addEventListener(e, touch, { passive: true });
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearInterval(timer);
      for (const e of events) window.removeEventListener(e, touch);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [active]);

  return active ? note : null;
}
