export const IDLE_MS = 45_000;
export const BREAK_MS = 12 * 60 * 60 * 1000;
const KEY = "ssu-last-visit";

export function isIdle(lastInteractionAt: number, now: number): boolean {
  return now - lastInteractionAt >= IDLE_MS;
}

export function isReturnAfterBreak(lastVisitAt: number | null, now: number): boolean {
  return lastVisitAt !== null && now - lastVisitAt > BREAK_MS;
}

export function readLastVisit(storage: Pick<Storage, "getItem"> | null): number | null {
  try {
    const raw = storage?.getItem(KEY);
    if (raw == null) return null;
    const n = Number(raw);
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

export function writeLastVisit(storage: Pick<Storage, "setItem"> | null, now: number): void {
  try {
    storage?.setItem(KEY, String(now));
  } catch {
    // magazyn niedostępny (tryb prywatny): powitanie po przerwie po prostu się nie pojawi
  }
}
