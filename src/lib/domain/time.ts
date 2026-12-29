import { plural } from "./plural.ts";

// Doby liczymy w strefie Europe/Warsaw, bo seria dni
// ma się zgadzać z zegarem uczestnika, a nie z UTC (serwery Vercel chodzą w UTC).
const TZ = "Europe/Warsaw";

const fmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Klucz doby w formacie YYYY-MM-DD w strefie Europe/Warsaw. */
export function dayKey(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  return fmt.format(date);
}

/** Klucz doby przesuniętej o n dni kalendarzowych. */
export function addDays(key: string, n: number): string {
  return new Date(Date.parse(`${key}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

/** Dzień tygodnia: 0 to poniedziałek, 6 to niedziela. */
export function weekdayIndex(key: string): number {
  return (new Date(`${key}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/** Różnica w pełnych dobach kalendarzowych: b - a (klucze YYYY-MM-DD). */
export function dayDiff(a: string, b: string): number {
  const ms = Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

const longDate = new Intl.DateTimeFormat("pl-PL", { timeZone: "UTC", day: "numeric", month: "long" });

/** Istniejąca data w formacie YYYY-MM-DD (odrzuca np. 30 lutego). */
export function isDateKey(v: string): boolean {
  const ms = /^\d{4}-\d{2}-\d{2}$/.test(v) ? Date.parse(`${v}T00:00:00Z`) : NaN;
  return !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === v;
}

/** „31 stycznia” z klucza YYYY-MM-DD. */
export const dateText = (key: string) => longDate.format(new Date(`${key}T00:00:00Z`));

/** Termin questów słowami. Po terminie aplikacja nie blokuje oddawania, więc mówimy to wprost. */
export function deadlineLine(deadline: string, today: string): string | null {
  if (!isDateKey(deadline)) return null;
  const left = dayDiff(today, deadline);
  const date = dateText(deadline);
  if (left < 0) return `Termin minął ${date}. Nadal możesz oddać questy.`;
  if (left === 0) return "Termin mija dziś";
  return `Termin: ${date}, ${plural(left, "został", "zostały", "zostało")} ${left} ${left === 1 ? "dzień" : "dni"}`;
}
