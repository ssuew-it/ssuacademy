import { describe, expect, it } from "vitest";
import { STEP_TYPES, isQuestion, type Step } from "../src/lib/domain/modules.ts";
import { evaluate, isComplete, parseNumber, shuffledIndexes } from "../src/lib/domain/step-answers.ts";
import { emptyRow } from "../src/lib/repo/repository.ts";

const parse = (type: string, o: Record<string, string>) => STEP_TYPES[type]({ ...emptyRow("steps"), lessonId: "L", order: "1", type, body: "Treść", ...o });
const step = (type: string, o: Record<string, string>): Step => {
  const r = parse(type, o);
  if ("errors" in r) throw new Error(r.errors.join("; "));
  return r.step;
};
const errors = (type: string, o: Record<string, string>) => {
  const r = parse(type, o);
  return "errors" in r ? r.errors : [];
};

describe("WIELE", () => {
  const s = step("WIELE", { options: "a|b|c|d", correct: "1, 3" });
  it("dobra odpowiedź to dokładnie ten sam zestaw, w dowolnej kolejności", () => {
    expect(evaluate(s, [2, 0]).good).toBe(true);
    expect(evaluate(s, [0]).good).toBe(false);
    expect(evaluate(s, [0, 1, 2]).good).toBe(false);
  });
  it("bez zaznaczenia nie da się sprawdzić", () => {
    expect(isComplete(s, [])).toBe(false);
    expect(isComplete(s, null)).toBe(false);
    expect(isComplete(s, [1])).toBe(true);
  });
  it("odrzuca numer spoza opcji, powtórkę i pusty klucz", () => {
    expect(errors("WIELE", { options: "a|b", correct: "3" })).not.toEqual([]);
    expect(errors("WIELE", { options: "a|b", correct: "1,1" })).not.toEqual([]);
    expect(errors("WIELE", { options: "a|b", correct: "" })).not.toEqual([]);
  });
});

describe("KOLEJNOŚĆ", () => {
  const s = step("KOLEJNOŚĆ", { options: "pierwszy|drugi|trzeci" });
  it("liczy się kolejność i komplet", () => {
    expect(isComplete(s, [0, 1])).toBe(false);
    expect(evaluate(s, [0, 1, 2]).good).toBe(true);
    expect(evaluate(s, [1, 0, 2]).good).toBe(false);
  });
  it("dwie takie same linijki są wymienne", () => {
    const code = step("KOLEJNOŚĆ", { options: "if (a) {\n  b();\n}\nif (c) {\n  d();\n}" });
    expect(code).toMatchObject({ kind: "order", items: ["if (a) {", "  b();", "}", "if (c) {", "  d();", "}"] });
    expect(evaluate(code, [0, 1, 5, 3, 4, 2]).good).toBe(true);
  });
  it("wymaga co najmniej trzech elementów", () => {
    expect(errors("KOLEJNOŚĆ", { options: "a|b" })).not.toEqual([]);
  });
});

describe("DOPASUJ", () => {
  const s = step("DOPASUJ", { options: "papier::materiały|autokar::usługi|markery::materiały" });
  it("składa kategorie bez powtórzeń i sprawdza każdy element", () => {
    expect(s).toMatchObject({ kind: "match", targets: ["materiały", "usługi"], items: [{ target: 0 }, { target: 1 }, { target: 0 }] });
    expect(isComplete(s, [0, -1, 0])).toBe(false);
    expect(evaluate(s, [0, 1, 0]).good).toBe(true);
    const bad = evaluate(s, [0, 0, 0]);
    expect(bad.good).toBe(false);
    expect(bad.text).toContain("2 z 3");
  });
  it("odrzuca element bez pary i jedną wspólną kategorię", () => {
    expect(errors("DOPASUJ", { options: "a::x|b" })).not.toEqual([]);
    expect(errors("DOPASUJ", { options: "a::x|b::x" })).not.toEqual([]);
  });
});

describe("LUKI", () => {
  const s = step("LUKI", { body: "Netto plus ___ daje ___.", options: "brutto|VAT|marża", correct: "2,1" });
  it("sprawdza każdą lukę", () => {
    expect(evaluate(s, [1, 0]).good).toBe(true);
    expect(evaluate(s, [0, 1]).good).toBe(false);
    expect(isComplete(s, [1, -1])).toBe(false);
  });
  it("ten sam wyraz w dwóch miejscach banku jest wymienny", () => {
    const dup = step("LUKI", { body: "___ i ___", options: "x|x|y", correct: "1,2" });
    expect(evaluate(dup, [1, 0]).good).toBe(true);
  });
  it("liczba luk musi zgadzać się z kluczem", () => {
    expect(errors("LUKI", { body: "___ i ___", options: "a|b", correct: "1" })).not.toEqual([]);
    expect(errors("LUKI", { body: "bez luk", options: "a|b", correct: "1" })).not.toEqual([]);
  });
});

describe("LICZBA", () => {
  const s = step("LICZBA", { options: "zł", correct: "1230,50" });
  it("czyta polski zapis kwoty", () => {
    for (const v of ["1230,5", "1 230,50", "1230.50 zł", "1\u00a0230,50zł", "1.230,50"]) expect(parseNumber(v)).toBe(1230.5);
    expect(parseNumber("-5%")).toBe(-5);
    for (const v of ["", "abc", "12a", "1,2,3"]) expect(parseNumber(v)).toBeNull();
  });
  it("przyjmuje tylko właściwą kwotę", () => {
    expect(evaluate(s, "1 230,50 zł").good).toBe(true);
    expect(evaluate(s, "1230,60").good).toBe(false);
    expect(evaluate(s, "1230").text).toContain("1230,5 zł");
    expect(isComplete(s, "dużo")).toBe(false);
  });
  it("tolerancja po znaku ±", () => {
    const t = step("LICZBA", { correct: "33,3 ± 0,1" });
    expect(evaluate(t, "33,33").good).toBe(true);
    expect(evaluate(t, "33,5").good).toBe(false);
  });
  it("odrzuca klucz, który nie jest liczbą", () => {
    expect(errors("LICZBA", { correct: "sto" })).not.toEqual([]);
  });
});

describe("WPISZ", () => {
  const s = step("WPISZ", { correct: "return|zwróć" });
  it("nie czepia się wielkości liter, spacji i cudzysłowów", () => {
    for (const v of ["return", " Return ", "„return”", '"RETURN"', "zwróć"]) expect(evaluate(s, v).good).toBe(true);
    expect(evaluate(s, "retrun").good).toBe(false);
    expect(evaluate(s, "retrun").text).toContain("return");
  });
});

describe("ZNAJDŹ", () => {
  const s = step("ZNAJDŹ", { options: "Faktura 1/2027\nRazem: 100 zł\n\n  VAT: 99 zł", correct: "3" });
  it("linie dokumentu zachowują wcięcia, puste znikają", () => {
    expect(s).toMatchObject({ kind: "spot", lines: ["Faktura 1/2027", "Razem: 100 zł", "  VAT: 99 zł"], correct: [2] });
    expect(evaluate(s, [2]).good).toBe(true);
    expect(evaluate(s, [1]).good).toBe(false);
  });
});

describe("TEKST", () => {
  const s = step("TEKST", { options: "Jest kwota|Jest termin", correct: "Wzór odpowiedzi" });
  it("nie ocenia, tylko pokazuje wzór, i nie liczy się jako pytanie", () => {
    expect(s).toMatchObject({ kind: "open", checklist: ["Jest kwota", "Jest termin"], sample: "Wzór odpowiedzi" });
    expect(evaluate(s, "moja odpowiedź").good).toBeNull();
    expect(isQuestion(s)).toBe(false);
    expect(isComplete(s, "krótko")).toBe(false);
    expect(isComplete(s, "To jest moja odpowiedź.")).toBe(true);
  });
  it("wymaga wzoru", () => {
    expect(errors("TEKST", { options: "a|b", correct: "" })).not.toEqual([]);
  });
});

describe("dotychczasowe typy", () => {
  it("działają jak dawniej", () => {
    expect(evaluate(step("WYBÓR", { options: "a|b", correct: "2" }), 1).good).toBe(true);
    expect(evaluate(step("PRAWDA_FAŁSZ", { correct: "FAŁSZ" }), 1).good).toBe(true);
    expect(evaluate(step("SCENARIUSZ", { options: "a::x|b::y" }), 0)).toMatchObject({ good: null, text: "x" });
    expect(evaluate(step("SCENARIUSZ", { options: "a::x|b::y", correct: "2" }), 0).text).toContain("Najlepsza opcja: b");
  });
});

describe("shuffledIndexes", () => {
  it("jest powtarzalne, pełne i nigdy nie zdradza gotowej kolejności", () => {
    for (const items of [["a", "b", "c"], ["x", "y"], ["1", "2", "3", "4", "5", "6"]]) {
      const a = shuffledIndexes(items);
      expect(a).toEqual(shuffledIndexes(items));
      expect([...a].sort()).toEqual(items.map((_, i) => i));
      expect(a).not.toEqual(items.map((_, i) => i));
    }
  });
});
