import { dateText, isDateKey } from "./time.ts";

// Ścieżki osób. Świeżątko (okres próbny po rekrutacji) to nie Świeżak: ma własne, prostsze
// zadania i własny termin, a pełnej Matrycy nie robi. Świeżaki i Działacze robią to samo.

export const TRACKS = ["ŚWIEŻĄTKO", "ŚWIEŻAK", "DZIAŁACZ"] as const;
export type Track = (typeof TRACKS)[number];

/** Kolumnę wypełnia się też ręcznie, więc wielkość liter i brak ogonków nie mogą zmienić grupy. */
export function isTrial(track: string | undefined): boolean {
  return (track ?? "").normalize("NFD").replace(/\p{M}/gu, "").trim().toUpperCase().startsWith("SWIEZAT");
}

/** Zadanie z pustą ścieżką jest dla wszystkich poza Świeżątkami. */
export function questsForTrack<T extends { track?: string }>(quests: T[], track: string | undefined): T[] {
  return quests.filter((q) => isTrial(q.track) === isTrial(track));
}

export interface TrackSchedule {
  /** YYYY-MM-DD albo pusty tekst. */
  start: string;
  deadline: string;
  open: boolean;
}

/** Bez wpisanej daty startu zadania Świeżątek czekają. Reszta nie ma daty startu. */
export function scheduleFor(
  config: { deadline?: string; trialStart?: string; trialDeadline?: string } | undefined,
  track: string | undefined,
  today: string,
): TrackSchedule {
  if (!isTrial(track)) return { start: "", deadline: config?.deadline?.trim() ?? "", open: true };
  const start = config?.trialStart?.trim() ?? "";
  return { start, deadline: config?.trialDeadline?.trim() ?? "", open: isDateKey(start) && start <= today };
}

/** Zdanie dla osoby, której zadania jeszcze się nie zaczęły; null, gdy już trwają. */
export function openingLine({ start, deadline, open }: TrackSchedule): string | null {
  if (open) return null;
  if (!isDateKey(start)) return "Twoje questy jeszcze nie ruszyły. Datę startu podamy tutaj.";
  const until = isDateKey(deadline) ? ` Czas na nie będzie do ${dateText(deadline)}.` : "";
  return `Twoje questy ruszają ${dateText(start)}.${until}`;
}

/** Kolejność na listach Zarządu: najpierw pełna Matryca, potem zadania Świeżątek. */
export function byTrackAndOrder(a: { track?: string; order: string }, b: { track?: string; order: string }): number {
  return Number(isTrial(a.track)) - Number(isTrial(b.track)) || Number(a.order) - Number(b.order);
}
