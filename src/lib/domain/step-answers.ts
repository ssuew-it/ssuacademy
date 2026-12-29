import type { Step } from "./modules.ts";

// Odpowiedzi na kroki lekcji: czy można już sprawdzić i czy jest dobrze. Czysta logika.

/** Numer opcji, lista numerów (zestaw, kolejność albo przypisania; -1 = jeszcze puste) lub wpisany tekst. */
export type Answer = number | number[] | string;

export interface Evaluation {
  /** null: bez oceny (scenariusz bez klucza, własny tekst). */
  good: boolean | null;
  text: string;
  explanation: string;
}

export const OPEN_MIN_CHARS = 15;

/** Liczba po polsku: spacje w tysiącach, przecinek, „zł” albo „%” na końcu. */
export function parseNumber(raw: string): number | null {
  let v = raw.replace(/\s/g, "").replace(/(zł|pln|%)$/i, "").replace("−", "-");
  if (v.includes(",")) v = v.replace(/\./g, "").replace(",", ".");
  return /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : null;
}

const formatNumber = (n: number) => String(n).replace(".", ",");
const plain = (v: string) => v.trim().replace(/^["'„”`]+|["'”`.]+$/g, "").replace(/\s+/g, " ").trim().toLowerCase();
const sameSet = (a: number[], b: number[]) => a.length === b.length && a.every((n) => b.includes(n));

/** Które pozycje listy są na swoim miejscu. Dla kroków ze składaniem odpowiedzi z kilku części. */
export function hits(step: Step, answer: Answer | null): boolean[] {
  if (!Array.isArray(answer)) return [];
  if (step.kind === "order") return step.items.map((text, i) => step.items[answer[i]] === text);
  if (step.kind === "match") return step.items.map((item, i) => answer[i] === item.target);
  if (step.kind === "gaps") return step.correct.map((c, i) => step.bank[answer[i]] === step.bank[c]);
  return [];
}

export function isComplete(step: Step, answer: Answer | null): boolean {
  if (answer === null) return false;
  switch (step.kind) {
    case "multi":
    case "spot":
      return Array.isArray(answer) && answer.length > 0;
    case "order":
    case "match":
      return Array.isArray(answer) && answer.length === step.items.length && answer.every((n) => n >= 0);
    case "gaps":
      return Array.isArray(answer) && answer.length === step.correct.length && answer.every((n) => n >= 0);
    case "number":
      return typeof answer === "string" && parseNumber(answer) !== null;
    case "input":
      return typeof answer === "string" && answer.trim() !== "";
    case "open":
      return typeof answer === "string" && answer.trim().length >= OPEN_MIN_CHARS;
    default:
      return typeof answer === "number";
  }
}

const YES = "Zgadza się!";

export function evaluate(step: Step, answer: Answer): Evaluation {
  const explanation = step.kind === "card" ? "" : step.explanation;
  const verdict = (good: boolean, miss: string): Evaluation => ({ good, text: good ? YES : `Tym razem nie. ${miss}`, explanation });

  switch (step.kind) {
    case "choice":
      return verdict(answer === step.correct, `Poprawna odpowiedź: ${step.options[step.correct]}`);
    case "truefalse":
      return verdict((answer === 0) === step.correct, `Poprawna odpowiedź: ${step.correct ? "Prawda" : "Fałsz"}`);
    case "scenario": {
      const best = step.correct !== null && answer !== step.correct ? ` Najlepsza opcja: ${step.options[step.correct].text}` : "";
      return {
        good: step.correct === null ? null : answer === step.correct,
        text: `${step.options[answer as number].feedback}${best}`,
        explanation,
      };
    }
    case "multi":
      return verdict(sameSet(answer as number[], step.correct), "Dobre odpowiedzi zaznaczyliśmy na liście.");
    case "spot":
      return verdict(sameSet(answer as number[], step.correct), "Właściwe linijki zaznaczyliśmy w tekście.");
    case "order":
    case "match":
    case "gaps": {
      const list = hits(step, answer);
      const ok = list.filter(Boolean).length;
      return verdict(ok === list.length, `Na swoim miejscu: ${ok} z ${list.length}.`);
    }
    case "number": {
      const given = parseNumber(answer as string);
      const good = given !== null && Math.abs(given - step.correct) <= step.tolerance + 1e-9;
      return verdict(good, `Poprawny wynik: ${formatNumber(step.correct)}${step.unit ? ` ${step.unit}` : ""}`);
    }
    case "input":
      return verdict(step.accepted.some((a) => plain(a) === plain(answer as string)), `Poprawna odpowiedź: ${step.accepted[0]}`);
    case "open":
      return { good: null, text: "Porównaj swoją odpowiedź ze wzorem.", explanation };
    default:
      return { good: null, text: "", explanation };
  }
}

/** Powtarzalne tasowanie: ten sam krok wygląda tak samo na serwerze i w przeglądarce. */
export function shuffledIndexes(items: string[]): number[] {
  const out = items.map((_, i) => i);
  let seed = [...items.join("|")].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
  for (let i = out.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((seed / 2 ** 32) * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  // Gotowa kolejność zdradzałaby odpowiedź.
  if (out.length > 1 && out.every((n, i) => items[n] === items[i])) out.push(out.shift()!);
  return out;
}
