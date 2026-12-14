"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import {
  isIdle,
  isReturnAfterBreak,
  readLastVisit,
  writeLastVisit,
} from "@/lib/mascot-behavior";

// Pozy Nastukana. Pliki w public/mascot generuje `npm run mascot` ze źródeł
// w design/mascot-src. Nazwy pozy = nazwa pliku.
export const POSES = {
  wita: "Nastukan macha skrzydłem na powitanie",
  mysli: "Nastukan się zastanawia",
  swietuje: "Nastukan świętuje z konfetti",
  wspiera: "Nastukan pokazuje kciuk w górę",
  spi: "Nastukan śpi",
  olsnienie: "Nastukan ma pomysł",
} as const;

export type Pose = keyof typeof POSES;

type Props = {
  pose: Pose;
  size?: number;
  priority?: boolean;
  /** Ruch (kołysanie, dotyk, przejścia póz). Tylko na ekranach uczestnika. */
  animated?: boolean;
  /** Po bezczynności maskotka zasypia. Wymaga `animated`. */
  idleSleep?: boolean;
  /** Zmiana wartości wyzwala podskok. */
  hopKey?: number;
  /** Po powrocie po przerwie macha na powitanie. */
  welcomeBack?: boolean;
};

function Layer({ pose, size, priority, className }: { pose: Pose; size: number; priority?: boolean; className?: string }) {
  return (
    <Image
      src={`/mascot/${pose}.webp`}
      alt={POSES[pose]}
      fill
      sizes={`${size}px`}
      priority={priority}
      className={`object-contain ${className ?? ""}`}
    />
  );
}

export function Mascot({
  pose,
  size = 160,
  priority = false,
  animated = false,
  idleSleep = false,
  hopKey,
  welcomeBack = false,
}: Props) {
  const [asleep, setAsleep] = useState(false);
  const [welcome, setWelcome] = useState(false);
  const [anim, setAnim] = useState<{ n: number; kind: "tap" | "hop" }>({ n: 0, kind: "tap" });
  const [seenHop, setSeenHop] = useState(hopKey);
  const effective: Pose = !animated ? pose : asleep ? "spi" : welcome ? "wita" : pose;
  const [layers, setLayers] = useState<{ cur: Pose; prev: Pose | null }>({ cur: effective, prev: null });
  const lastInteraction = useRef(0);

  // Zmiana pozy: poprzednia zostaje na chwilę pod spodem (crossfade).
  if (animated && effective !== layers.cur) setLayers({ cur: effective, prev: layers.cur });
  if (animated && hopKey !== seenHop) {
    setSeenHop(hopKey);
    setAnim({ n: anim.n + 1, kind: "hop" });
  }

  useEffect(() => {
    if (!layers.prev) return;
    const t = setTimeout(() => setLayers((l) => ({ ...l, prev: null })), 220);
    return () => clearTimeout(t);
  }, [layers.prev]);

  useEffect(() => {
    if (!animated || !idleSleep) return;
    lastInteraction.current = Date.now();
    const wake = () => {
      lastInteraction.current = Date.now();
      setAsleep(false);
    };
    const events = ["pointerdown", "keydown", "scroll"] as const;
    for (const e of events) window.addEventListener(e, wake, { passive: true });
    const timer = setInterval(() => {
      if (isIdle(lastInteraction.current, Date.now())) setAsleep(true);
    }, 5000);
    return () => {
      for (const e of events) window.removeEventListener(e, wake);
      clearInterval(timer);
    };
  }, [animated, idleSleep]);

  useEffect(() => {
    if (!animated || !welcomeBack) return;
    let hide: ReturnType<typeof setTimeout> | undefined;
    const start = setTimeout(() => {
      let storage: Storage | null = null;
      try {
        storage = window.localStorage;
      } catch {
        storage = null;
      }
      const now = Date.now();
      if (isReturnAfterBreak(readLastVisit(storage), now)) {
        setWelcome(true);
        hide = setTimeout(() => setWelcome(false), 4000);
      }
      writeLastVisit(storage, now);
    }, 0);
    return () => {
      clearTimeout(start);
      clearTimeout(hide);
    };
  }, [animated, welcomeBack]);

  const box = { width: size, height: size };

  if (!animated) {
    return (
      <div className="relative shrink-0" style={box}>
        <Layer pose={pose} size={size} priority={priority} />
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setAnim({ n: anim.n + 1, kind: "tap" })}
      className="relative shrink-0 cursor-pointer rounded-full"
      style={box}
    >
      <span key={anim.n} className={`absolute inset-0 block ${anim.n > 0 ? (anim.kind === "tap" ? "mascot-tap" : "mascot-hop") : ""}`}>
        <span className="mascot-bob absolute inset-0 block">
          {layers.prev && <Layer pose={layers.prev} size={size} className="mascot-prev" />}
          <Layer pose={layers.cur} size={size} priority={priority} className={layers.prev ? "mascot-fade-in" : ""} />
        </span>
      </span>
    </button>
  );
}
