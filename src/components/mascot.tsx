"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  isIdle,
  isReturnAfterBreak,
  readLastVisit,
  writeLastVisit,
} from "@/lib/mascot-behavior";
import { loopSrc, staticSrc, type PoseId } from "@/lib/mascot-assets";

// Pozy Nastukana. Statyczne pliki w public/mascot generuje `npm run mascot` ze źródeł
// w design/mascot-v3/poses, a pętle klatkowe leżą w public/mascot/loops (zob. mascot-assets.ts).
// Nazwy pozy = nazwa pliku.
export const POSES = {
  wita: "Nastukan macha skrzydłem na powitanie",
  mysli: "Nastukan się zastanawia",
  swietuje: "Nastukan świętuje z konfetti",
  wspiera: "Nastukan pokazuje kciuk w górę",
  spi: "Nastukan śpi",
  olsnienie: "Nastukan ma pomysł",
  czeka: "Nastukan czeka przy klepsydrze",
  wysyla: "Nastukan puszcza papierowy samolot",
  oddech: "Nastukan bierze spokojny oddech przy kubku herbaty",
  hej: "Nastukan macha obok budzika",
  promocja: "Nastukan świętuje z megafonem i zdjęciami",
  kz: "Nastukan świętuje wśród latających kopert",
  dijk: "Nastukan świętuje z książkami i biretem",
  hr: "Nastukan świętuje z ludźmi i sercami",
  finanse: "Nastukan podrzuca banknoty",
  administracja: "Nastukan żongluje kartkami",
} as const satisfies Record<PoseId, string>;

export type Pose = PoseId;

type Props = {
  pose: Pose;
  size?: number;
  /** Na niskim ekranie zmniejsza maskotkę, żeby zmieściło się to, co pod nią. */
  fit?: boolean;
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

const REDUCED = "(prefers-reduced-motion: reduce)";

/** Czy użytkownik prosi o mniej ruchu. Na serwerze `true`, więc pętle nie są pobierane przed hydracją. */
function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(REDUCED);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(REDUCED).matches,
    () => true,
  );
}

/**
 * Jedna poza. Statyczny obraz jest zawsze w DOM (opis dla czytników, tło do czasu załadowania
 * i wersja dla `prefers-reduced-motion`). Pętla klatkowa (animowany WebP z przezroczystością)
 * pojawia się nad nim, gdy się załaduje, i wtedy statyczny obraz znika.
 */
function Layer({
  pose,
  size,
  priority,
  className,
  loop = false,
}: {
  pose: Pose;
  size: number;
  priority?: boolean;
  className?: string;
  loop?: boolean;
}) {
  const reduced = usePrefersReducedMotion();
  // Gotowość pętli jest przypisana do konkretnej pozy, żeby po zmianie pozy nie zostało puste miejsce.
  const [readyPose, setReadyPose] = useState<Pose | null>(null);
  const ready = readyPose === pose;
  const showLoop = loop && !reduced;
  const loopVisible = showLoop && ready;
  return (
    <>
      <Image
        src={staticSrc(pose)}
        alt={POSES[pose]}
        fill
        sizes={`${size}px`}
        priority={priority}
        className={`object-contain ${loopVisible ? "opacity-0" : ""} ${className ?? ""}`}
      />
      {showLoop && (
        // eslint-disable-next-line @next/next/no-img-element -- animowany WebP: optymalizator Next.js mógłby zgubić animację
        <img
          key={pose}
          src={loopSrc(pose)}
          alt=""
          aria-hidden
          decoding="async"
          onLoad={() => setReadyPose(pose)}
          className={`absolute inset-0 h-full w-full object-contain ${loopVisible ? "" : "opacity-0"} ${className ?? ""}`}
        />
      )}
    </>
  );
}

export function Mascot({
  pose,
  size = 160,
  fit = false,
  priority = false,
  animated = false,
  idleSleep = false,
  hopKey,
  welcomeBack = false,
}: Props) {
  const reduced = usePrefersReducedMotion();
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

  const side = fit ? `min(${size}px, 24svh)` : size;
  const box = { width: side, height: side };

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
      // Bez ruchu dotknięcie nic nie robi, więc klawiatura omija maskotkę.
      tabIndex={reduced ? -1 : undefined}
      onClick={() => setAnim({ n: anim.n + 1, kind: "tap" })}
      className="relative shrink-0 cursor-pointer rounded-full"
      style={box}
    >
      <span key={anim.n} className={`absolute inset-0 block ${anim.n > 0 ? (anim.kind === "tap" ? "mascot-tap" : "mascot-hop") : ""}`}>
        <span className="absolute inset-0 block">
          {layers.prev && <Layer pose={layers.prev} size={size} className="mascot-prev" />}
          <Layer pose={layers.cur} size={size} priority={priority} loop className={layers.prev ? "mascot-fade-in" : ""} />
        </span>
      </span>
    </button>
  );
}
