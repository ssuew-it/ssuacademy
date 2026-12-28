import type { PoseId } from "../mascot-assets.ts";

/** Po tylu ms czekania zmienia się komunikat. Te same progi ma ekran ładowania (globals.css: late-1, late-2). */
export const WAIT_LONG_MS = 4_000;
export const WAIT_VERY_LONG_MS = 10_000;

/** Zapis w toku. Najpierw co się dzieje, potem że to normalne, na końcu że praca jest bezpieczna. */
export function sendingNote(elapsedMs: number, label: string): { pose: PoseId; text: string } {
  if (elapsedMs >= WAIT_VERY_LONG_MS) {
    return { pose: "czeka", text: "Wolno dziś idzie, ale nadal próbuję. Zostaw tę stronę otwartą." };
  }
  if (elapsedMs >= WAIT_LONG_MS) return { pose: "wysyla", text: "Jeszcze chwila, już leci." };
  return { pose: "wysyla", text: label };
}

/** Ekran błędu. `failed`: ile ponownych prób już się nie udało. */
export function errorNote(failed: number): string {
  if (failed >= 2) {
    return "Nadal nie działa, więc to nie jest chwilowe. Wróć za kilka minut, a jeśli to się powtórzy, napisz na kontakt@samorzad.ue.wroc.pl.";
  }
  if (failed === 1) return "Jeszcze nie. Weź spokojny oddech razem ze mną i spróbuj za kilka sekund.";
  return "To nie Twoja wina, a oddane odpowiedzi są bezpieczne. Spróbuj jeszcze raz, zwykle wystarczy chwila.";
}
