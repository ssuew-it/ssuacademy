// Punkty zdobyte na ekranie wyniku, które mają dopiero wlecieć do licznika w górnym pasku.
// Ekran wyniku nie ma paska, więc czekają tu do następnej strony, która go pokaże.
// Tylko pamięć karty: na serwerze i po pełnym odświeżeniu jest zero, licznik pokazuje wtedy
// od razu właściwą wartość. Zapis punktów w arkuszu od tego nie zależy.
let pending = 0;
let last: Flight | null = null;

export interface Flight {
  gained: number;
  /** Chwila (performance.now), w której dolatuje pierwsza gwiazdka i rusza licznik. */
  landsAt: number;
  endsAt: number;
}

/** Czas lotu gwiazdek w ms. Musi się zgadzać z .points-star w globals.css. */
export const FLIGHT_MS = 700;
const STAGGER_MS = 80;
/** Czas dobijania licznika po dotarciu pierwszej gwiazdki. */
export const COUNT_MS = 700;

export function addPendingPoints(points: number): void {
  if (Number.isFinite(points) && points > 0) pending += points;
}

/** Odczyt bez zerowania, bezpieczny w trakcie renderu. */
export function peekPendingPoints(): number {
  return pending;
}

export function clearPendingPoints(): void {
  pending = 0;
  last = null;
}

/** Zabiera czekające punkty i zaczyna lot. Null, gdy nic nie czeka. */
export function takeFlight(now: number): Flight | null {
  if (pending <= 0) return null;
  last = { gained: pending, landsAt: now + FLIGHT_MS, endsAt: now + FLIGHT_MS + COUNT_MS };
  pending = 0;
  return last;
}

/** Od jakiej wartości licznik ma zacząć. Nigdy poniżej zera. */
export function countStart(total: number, gained: number): number {
  return Math.max(0, total - gained);
}

/** Opóźnienia startu kolejnych gwiazdek: od 3 do 7, zależnie od liczby punktów. */
export function starDelays(gained: number): number[] {
  if (gained <= 0) return [];
  const count = Math.min(7, Math.max(3, Math.ceil(gained / 10)));
  return Array.from({ length: count }, (_, i) => i * STAGGER_MS);
}

/** Jak długo po locie nowe dane mogą jeszcze dochodzić z serwera, a licznik dopiero ruszać. */
const LATE_DATA_MS = 5000;

/** Ile ms ma poczekać okno odznaki, żeby nie zasłonić punktów wlatujących do licznika. */
export function popupDelay(now: number): number {
  if (pending > 0) return FLIGHT_MS + COUNT_MS;
  if (!last || now > last.endsAt + LATE_DATA_MS) return 0;
  return Math.max(COUNT_MS, last.endsAt - now);
}
