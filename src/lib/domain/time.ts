// Doby liczymy w strefie Europe/Warsaw, bo "jeden quest dziennie" i seria dni
// mają zgadzać się z zegarem uczestnika, a nie z UTC (serwery Vercel chodzą w UTC).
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

/** Różnica w pełnych dobach kalendarzowych: b - a (klucze YYYY-MM-DD). */
export function dayDiff(a: string, b: string): number {
  const ms = Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}
