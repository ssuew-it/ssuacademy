import type { Pose } from "./gamification.ts";

// Reakcje Nastukana w lekcji. Ton: luzacki, studencki, nigdy karzący ani egzaminacyjny.
// Wybór wariantu zależy od numeru kroku (bez losowania), więc wynik jest powtarzalny i testowalny.

export interface Reaction {
  pose: Pose;
  text: string;
}

const pick = <T>(items: T[], n: number): T => items[((n % items.length) + items.length) % items.length];

const GOOD: string[] = ["Tak jest!", "Dobrze to wyłapałeś/aś.", "Trafione!", "Masz to opanowane."];
const MISS: string[] = [
  "Nic się nie stało, zapamiętasz to lepiej niż po samym czytaniu.",
  "Pomyłki też uczą. Zerknij na wyjaśnienie.",
  "Spokojnie, tu nikt nie zabiera punktów.",
];

/** Reakcja po sprawdzeniu odpowiedzi. `good: null` to scenariusz bez jednej dobrej drogi. */
export function reactionFor(input: { good: boolean | null; run: number; n: number }): Reaction {
  const { good, run, n } = input;
  if (good === null) return { pose: "mysli", text: "W życiu Samorządu rzadko jest jedna droga. Przeczytaj komentarz." };
  if (!good) return { pose: "wspiera", text: pick(MISS, n) };
  if (run >= 5) return { pose: "olsnienie", text: `${run} dobrych z rzędu! Jesteś w formie.` };
  if (run >= 3) return { pose: "olsnienie", text: `${run} z rzędu, tak trzymaj!` };
  return { pose: "swietuje", text: pick(GOOD, n) };
}

export type StepKindLite = "card" | "choice" | "truefalse" | "scenario" | "code";

/** Krótka wskazówka Nastukana nad krokiem. */
export function introFor(input: { kind: StepKindLite; index: number; total: number }): Reaction {
  const { kind, index, total } = input;
  if (index === total - 1 && total > 1) return { pose: "olsnienie", text: "Ostatni krok! Za chwilę punkty." };
  if (kind === "card") return { pose: "mysli", text: index === 0 ? "Zaczynamy! Przeczytaj, a zaraz sprawdzimy, co zostało w głowie." : "Zapamiętaj, to się przyda w pytaniu." };
  if (kind === "code") return { pose: "mysli", text: "Teraz Ty piszesz kod. Testy możesz uruchamiać, ile razy chcesz." };
  if (kind === "scenario") return { pose: "mysli", text: "Wyobraź sobie, że to dzieje się naprawdę. Co robisz?" };
  return { pose: "wita", text: "Twoja kolej!" };
}
