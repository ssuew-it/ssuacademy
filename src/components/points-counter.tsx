"use client";

import { useLayoutEffect, useState } from "react";
import { CountUp } from "@/components/count-up";
import { Star } from "@/components/progress";
import { COUNT_MS, countStart, peekPendingPoints, starDelays, takeFlight, type Flight } from "@/lib/points-flight";

/**
 * Licznik punktów w górnym pasku. Świeżo zdobyte punkty wlatują do niego jako gwiazdki.
 * Next (cacheComponents) chowa poprzednią stronę zamiast ją odmontować, więc ten komponent
 * często wraca ze starym stanem. Dlatego lot startuje w efekcie, który rusza przy każdym
 * pokazaniu strony, a nie tylko przy pierwszym renderze.
 */
export function PointsCounter({ points }: { points: number }) {
  const [from] = useState(() => countStart(points, peekPendingPoints()));
  const [flight, setFlight] = useState<Flight | null>(null);

  useLayoutEffect(() => {
    const next = takeFlight(performance.now());
    // Skończony lot znika, inaczej gwiazdki poleciałyby znów przy powrocie na stronę.
    // Jeden dodatkowy render przed malowaniem jest tu celowy: start lotu zależy od pokazania strony.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setFlight((prev) => next ?? (prev && prev.endsAt > performance.now() ? prev : null));
  }, []);

  return (
    <span className="relative flex shrink-0 items-center gap-1 font-extrabold tabular-nums">
      {/* Czytnik dostaje gotową liczbę, a nie każdą klatkę odliczania. */}
      <span className="sr-only">Punkty: {points}</span>
      <span key={flight ? `catch-${flight.landsAt}` : "idle"} className={flight ? "points-catch" : undefined}>
        <Star className="h-6 w-6 text-accent-deep" />
      </span>
      {flight &&
        starDelays(flight.gained).map((delay, i) => (
          <span
            key={`${flight.landsAt}-${i}`}
            aria-hidden
            className="points-star pointer-events-none absolute left-0"
            style={{ animationDelay: `${delay}ms`, "--spread": `${((i % 3) - 1) * 28}px` } as React.CSSProperties}
          >
            <Star className="h-6 w-6 text-accent" />
          </span>
        ))}
      <span aria-hidden>
        <CountUp value={points} from={from} notBefore={flight?.landsAt ?? 0} durationMs={COUNT_MS} />
      </span>
    </span>
  );
}
