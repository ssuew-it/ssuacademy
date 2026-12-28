import type { PoseId } from "../mascot-assets.ts";

/** Cisza przy zadaniu. Dłużej niż zwykłe zastanowienie się nad zdaniem. */
export const STUCK_MS = 90_000;
/** Krótkie zerknięcie do innej karty (Canva, strona Samorządu) to część pracy. */
export const AWAY_MS = 60_000;

/** Kiedy Nastukan woła osobę z powrotem do zadania i co wtedy mówi. */
export function attentionNote(s: {
  idleMs: number;
  /** Jak długo karta była ukryta tuż przed powrotem; null, gdy nikt nie wychodził. */
  awayMs: number | null;
  started: boolean;
}): { pose: PoseId; text: string } | null {
  if (s.awayMs !== null && s.awayMs >= AWAY_MS) {
    return {
      pose: "hej",
      text: s.started ? "Hej, dobrze Cię widzieć! Twój szkic czeka tak, jak był." : "Hej, dobrze Cię widzieć! Zadanie czeka.",
    };
  }
  if (s.idleMs >= STUCK_MS) {
    return {
      pose: "hej",
      text: s.started
        ? "Utknęła myśl? Dopisz jedno zdanie, nawet koślawe. Poprawisz je później."
        : "Nie wiesz, od czego zacząć? Napisz najpierw, kto to przeczyta i co ma zrobić.",
    };
  }
  return null;
}
