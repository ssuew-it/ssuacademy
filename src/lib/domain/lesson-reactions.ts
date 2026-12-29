import type { Pose } from "./gamification.ts";
import type { Step } from "./modules.ts";

// Reakcje Nastukana w lekcji. Ton: luzacki, studencki, nigdy karzący ani egzaminacyjny.
// Wybór wariantu zależy od numeru kroku (bez losowania), więc wynik jest powtarzalny i testowalny.

export interface Reaction {
  pose: Pose;
  text: string;
}

const pick = <T>(items: T[], n: number): T => items[((n % items.length) + items.length) % items.length];

const GOOD: string[] = ["Tak jest!", "Dobre oko!", "Trafione!", "No i pięknie."];
const MISS: string[] = [
  "To akurat było podchwytliwe. Zobacz, skąd ta odpowiedź.",
  "Też bym się tu wyłożył, a mam większy dziób. Zerknij na wyjaśnienie.",
  "Bywa. Punktów za to nie zabieram.",
];

/** Reakcja po sprawdzeniu odpowiedzi. `good: null` to scenariusz bez jednej dobrej drogi. */
export function reactionFor(input: { good: boolean | null; run: number; n: number; own?: boolean }): Reaction {
  const { good, run, n } = input;
  if (input.own) return { pose: "olsnienie", text: "Masz własną wersję. Zobacz, co warto z niej zostawić, a co dopisać." };
  if (good === null) return { pose: "mysli", text: "Da się to rozegrać na kilka sposobów. Zobacz, co może pójść dalej." };
  if (!good) return { pose: "wspiera", text: pick(MISS, n) };
  if (run >= 5) return { pose: "olsnienie", text: `${run} dobrych z rzędu! Jesteś w formie.` };
  if (run >= 3) return { pose: "olsnienie", text: `${run} z rzędu, tak trzymaj!` };
  return { pose: "swietuje", text: pick(GOOD, n) };
}

const HINTS: Partial<Record<Step["kind"], Reaction>> = {
  multi: { pose: "mysli", text: "Dobrych odpowiedzi może być kilka. Zaznacz wszystkie." },
  order: { pose: "mysli", text: "Co najpierw, a co potem? Ułóż to po swojemu." },
  match: { pose: "mysli", text: "Połącz to, co do siebie pasuje." },
  gaps: { pose: "mysli", text: "Ktoś zjadł parę słów. To nie ja. Wstaw je z powrotem." },
  number: { pose: "mysli", text: "Teraz liczymy. Kalkulator dozwolony." },
  input: { pose: "wita", text: "Tym razem wpisujesz odpowiedź samodzielnie." },
  spot: { pose: "mysli", text: "Coś tu nie gra. Znajdź to, zanim znajdzie ktoś inny." },
  script: { pose: "mysli", text: "Piszesz skrypt i od razu go uruchamiasz. Klocki nad edytorem piszą kod za Ciebie." },
  page: { pose: "mysli", text: "Budujesz stronę. Podgląd zmienia się razem z kodem." },
  posting: { pose: "mysli", text: "Siadasz do programu księgowego. Suma Wn musi być równa sumie Ma." },
  form: { pose: "mysli", text: "Przepisz dane z dokumentu. Program nie wyłapie pomyłki, więc patrz uważnie." },
  open: { pose: "wspiera", text: "Napisz po swojemu. Tu nie ma ocen." },
};

/** Krótka wskazówka Nastukana nad krokiem. */
export function introFor(input: { kind: Step["kind"]; index: number; total: number }): Reaction {
  const { kind, index, total } = input;
  if (index === total - 1 && total > 1) return { pose: "olsnienie", text: "Ostatni krok! Za chwilę punkty." };
  if (kind === "card") return { pose: "mysli", text: index === 0 ? "Zaczynamy! Przeczytaj, a zaraz sprawdzimy, co zostało w głowie." : "Przeczytaj uważnie, zaraz Cię o to zapytam." };
  if (kind === "code") return { pose: "mysli", text: "Teraz Ty piszesz kod. Testy możesz uruchamiać, ile razy chcesz." };
  if (kind === "scenario") return { pose: "mysli", text: "Wyobraź sobie, że to dzieje się naprawdę. Co robisz?" };
  return HINTS[kind] ?? { pose: "wita", text: "Twoja kolej!" };
}
