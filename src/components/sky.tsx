"use client";

import { useEffect, useRef } from "react";
import { MOOD_COLORS, moodForHour } from "@/lib/mood";

// Tło uczestnika: błękitne niebo z dryfującymi kształtami. Serwer renderuje nastrój
// „południe"; po zamontowaniu ustawiamy właściwy dla pory dnia przez zmienne CSS
// (bez setState, więc bez niezgodności hydracji).
export function Sky() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { from, to } = MOOD_COLORS[moodForHour(new Date().getHours())];
    el.style.setProperty("--sky-from", from);
    el.style.setProperty("--sky-to", to);
  }, []);
  return (
    <div ref={ref} aria-hidden className="sky">
      <span className="sky-shape sky-a" />
      <span className="sky-shape sky-b" />
      <span className="sky-shape sky-c" />
      <span className="login-spark" style={{ top: "12%", right: "18%" }} />
      <span className="login-spark" style={{ top: "44%", left: "8%", animationDelay: "-1.2s" }} />
      <span className="login-spark" style={{ top: "72%", right: "12%", animationDelay: "-0.6s" }} />
    </div>
  );
}
