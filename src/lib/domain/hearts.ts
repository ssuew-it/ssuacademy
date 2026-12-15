import { dayKey } from "./time.ts";

// Serduszka to energia na NOWE lekcje modułów (etap 4b), nie kara za błędy.
// Cel: regularność zamiast speedrunu całej platformy. Błąd w pytaniu nic nie kosztuje,
// ukończenie lekcji po raz pierwszy zużywa jedno serduszko, powtórki są za darmo.
// Stan jest funkcją czasów pierwszych ukończeń (zdarzenia LESSON_DONE), bez liczników.
// Matryca Kompetencji nigdy nie używa serduszek.

export const MAX_HEARTS = 3;
/** Co ile wraca jedno serduszko (3 serca + 1 co 8 h to ok. 3 nowe lekcje na dobę). */
export const HEART_REGEN_MS = 8 * 60 * 60 * 1000;

export interface HeartsState {
  hearts: number;
  max: number;
  /** ISO czasu, kiedy wróci kolejne serduszko, albo null przy pełnym zapasie. */
  nextAt: string | null;
}

interface Tick {
  hearts: number;
  /** Początek bieżącego odliczania (ms). Istotny tylko poniżej maksimum. */
  since: number;
}

function regen(s: Tick, at: number): Tick {
  if (s.hearts >= MAX_HEARTS) return { hearts: MAX_HEARTS, since: at };
  const n = Math.floor((at - s.since) / HEART_REGEN_MS);
  if (n <= 0) return s;
  const hearts = Math.min(MAX_HEARTS, s.hearts + n);
  return { hearts, since: hearts >= MAX_HEARTS ? at : s.since + n * HEART_REGEN_MS };
}

/** Stan serduszek w chwili `now`, dla podanych czasów (ISO) pierwszych ukończeń lekcji. */
export function heartsAt(spendTimes: string[], now: Date): HeartsState {
  const times = spendTimes
    .map((t) => Date.parse(t))
    .filter((t) => Number.isFinite(t))
    .sort((a, b) => a - b);

  let s: Tick = { hearts: MAX_HEARTS, since: 0 };
  for (const t of times) {
    s = regen(s, t);
    // Odliczanie startuje, gdy schodzimy z pełnego zapasu.
    if (s.hearts >= MAX_HEARTS) s = { hearts: MAX_HEARTS, since: t };
    s = { hearts: Math.max(0, s.hearts - 1), since: s.since };
  }
  s = regen(s, now.getTime());
  return {
    hearts: s.hearts,
    max: MAX_HEARTS,
    nextAt: s.hearts >= MAX_HEARTS ? null : new Date(s.since + HEART_REGEN_MS).toISOString(),
  };
}

/** "dziś o 18:30" albo "jutro o 06:15" w strefie Europe/Warsaw. */
export function whenText(iso: string, now: Date): string {
  const at = new Date(iso);
  const hm = new Intl.DateTimeFormat("pl-PL", { timeZone: "Europe/Warsaw", hour: "2-digit", minute: "2-digit" }).format(at);
  const same = dayKey(at) === dayKey(now);
  const tomorrow = dayKey(at) === dayKey(new Date(now.getTime() + 86_400_000));
  return `${same ? "dziś" : tomorrow ? "jutro" : dayKey(at)} o ${hm}`;
}
