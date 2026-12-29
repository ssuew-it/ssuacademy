import { describe, expect, it } from "vitest";
import { splitBlocks, checkOutput, checkPage, parsePageRules, type PageLike } from "../src/lib/domain/code-runner.ts";
import { postingTotals } from "../src/lib/domain/posting.ts";
import { buildCatalog, type Step } from "../src/lib/domain/modules.ts";
import { evaluate, isComplete } from "../src/lib/domain/step-answers.ts";
import { emptyRow } from "../src/lib/repo/repository.ts";

function build(cells: Record<string, string>) {
  return buildCatalog(
    [{ ...emptyRow("modules"), id: "M", title: "Moduł", active: "TRUE" }],
    [{ ...emptyRow("lessons"), id: "L", moduleId: "M", title: "Lekcja", active: "TRUE" }],
    [{ ...emptyRow("steps"), lessonId: "L", order: "1", body: "Treść", ...cells }],
  );
}
const step = <K extends Step["kind"]>(cells: Record<string, string>) => build(cells).modules[0].lessons[0].steps[0] as Extract<Step, { kind: K }>;
const errors = (cells: Record<string, string>) => build(cells).issues.filter((i) => i.level === "error").map((i) => i.message).join(" ");

describe("SKRYPT", () => {
  const cells = { type: "SKRYPT", options: "// start\n===\nconsole.log('Hej');\n===\nWypisz::console.log(\"\");\nPętla::for (const x of lista) {\n\n}", correct: "Hej" };
  it("czyta kod startowy, wzór, klocki i oczekiwany wynik", () => {
    const s = step<"script">(cells);
    expect(s).toMatchObject({ kind: "script", starter: "// start", solution: "console.log('Hej');", output: ["Hej"] });
    expect(s.blocks).toEqual([
      { label: "Wypisz", code: 'console.log("");' },
      { label: "Pętla", code: "for (const x of lista) {\n\n}" },
    ]);
  });
  it("klocki nie są obowiązkowe, wzór tak", () => {
    expect(step<"script">({ ...cells, options: "\n===\nconsole.log(1)" }).blocks).toEqual([]);
    expect(errors({ ...cells, options: "console.log(1)" })).toContain("===");
  });
  it("porównuje wypisane linie, a ~ znaczy: gdzieś w wyniku jest ten tekst", () => {
    expect(checkOutput(["Hej ", "Ola\nJan"], ["Hej", "Ola", "Jan"])).toBe(true);
    expect(checkOutput(["Hej"], ["Hej", "Ola"])).toBe(false);
    expect(checkOutput(["Hej", "Ola", "x"], ["Hej", "Ola"])).toBe(false);
    expect(checkOutput(["Zapisano: Ola, Jan"], ["~ola", "~Jan"])).toBe(true);
    expect(checkOutput(["Zapisano: Ola"], ["~Jan"])).toBe(false);
  });
  it("bez oczekiwanego wyniku wystarczy cokolwiek wypisać", () => {
    expect(checkOutput([], [])).toBe(false);
    expect(checkOutput(["cokolwiek"], [])).toBe(true);
  });
  it("klocki przed pierwszą etykietą są pomijane", () => {
    expect(splitBlocks("sierota\nA::b")).toEqual([{ label: "A", code: "b" }]);
  });
});

describe("STRONA", () => {
  const cells = { type: "STRONA", options: "<h1></h1>\n===\n<h1>Gala</h1>", correct: "h1 => nagłówek\nli x3 => trzy punkty listy\ncss:background => kolor tła" };
  it("czyta wymagania z opisem i liczbą", () => {
    expect(step<"page">(cells).rules).toEqual([
      { selector: "h1", min: 1, label: "nagłówek" },
      { selector: "li", min: 3, label: "trzy punkty listy" },
      { css: "background", min: 1, label: "kolor tła" },
    ]);
    expect(parsePageRules("h1").errors[0]).toContain("wymaganie 1");
    expect(errors({ ...cells, correct: "" })).toContain("wymaganie");
  });
  it("pusty znacznik się nie liczy, a obrazek i pole tak", () => {
    const doc = (map: Record<string, { textContent: string; tagName: string }[]>, css = ""): PageLike => ({
      querySelectorAll: (s: string) => (s === "style" ? [{ textContent: css, tagName: "STYLE" }] : (map[s] ?? [])),
    });
    const rules = parsePageRules("h1 => a\nimg => b\ncss:background => c").rules;
    expect(checkPage(doc({ h1: [{ textContent: "  ", tagName: "H1" }], img: [{ textContent: "", tagName: "IMG" }] }), rules)).toEqual([false, true, false]);
    expect(checkPage(doc({ h1: [{ textContent: "Gala", tagName: "H1" }] }, "body { Background: red }"), rules)).toEqual([true, false, true]);
  });
  it("błędny selektor to niespełnione wymaganie, nie awaria", () => {
    const doc: PageLike = { querySelectorAll: () => { throw new Error("zły selektor"); } };
    expect(checkPage(doc, parsePageRules("[[ => x").rules)).toEqual([false]);
  });
});

describe("KSIĘGOWANIE", () => {
  const cells = { type: "KSIĘGOWANIE", options: "402 Usługi obce\n221 VAT naliczony\n202 Dostawcy\n130 Bank", correct: "Wn 402 1000\nWn 221 230\nMa 202 1 230,00" };
  const s = () => step<"posting">(cells);
  const wn = (account: number, amount: string) => ({ side: "Wn" as const, account, amount });
  const ma = (account: number, amount: string) => ({ side: "Ma" as const, account, amount });

  it("czyta plan kont i wzorcowy zapis", () => {
    expect(s().accounts[0]).toEqual({ number: "402", name: "Usługi obce" });
    expect(s().correct).toEqual([
      { side: "Wn", account: 0, amount: 1000 },
      { side: "Wn", account: 1, amount: 230 },
      { side: "Ma", account: 2, amount: 1230 },
    ]);
  });
  it("odrzuca wzór z nieznanym kontem albo nierównymi stronami", () => {
    expect(errors({ ...cells, correct: "Wn 999 10\nMa 202 10" })).toContain("999");
    expect(errors({ ...cells, correct: "Wn 402 10\nMa 202 11" })).toContain("równe");
    expect(errors({ ...cells, correct: "Winien 402 10" })).toContain("Wn 402 1000");
  });
  it("program nie przyjmie zapisu, który się nie bilansuje albo ma luki", () => {
    expect(isComplete(s(), { rows: [wn(0, "1000"), ma(2, "1230")] })).toBe(false);
    expect(isComplete(s(), { rows: [wn(-1, "1230"), ma(2, "1230")] })).toBe(false);
    expect(isComplete(s(), { rows: [wn(0, "0"), ma(2, "0")] })).toBe(false);
    expect(isComplete(s(), { rows: [wn(0, "1230"), ma(2, "1 230,00"), wn(-1, "")] })).toBe(true);
  });
  it("kolejność pozycji i podział kwoty nie mają znaczenia", () => {
    expect(evaluate(s(), { rows: [ma(2, "1230"), wn(1, "230"), wn(0, "400"), wn(0, "600")] }).good).toBe(true);
  });
  it("mówi, co jest nie tak: odwrócone strony, konto albo kwota", () => {
    expect(evaluate(s(), { rows: [ma(0, "1000"), ma(1, "230"), wn(2, "1230")] }).text).toContain("odwrotnie");
    expect(evaluate(s(), { rows: [wn(3, "1000"), wn(1, "230"), ma(2, "1230")] }).text).toContain("402 Usługi obce");
    expect(evaluate(s(), { rows: [wn(0, "1230"), ma(2, "1230")] }).good).toBe(false);
  });
  it("sumuje strony bez błędów zaokrągleń", () => {
    expect(postingTotals([wn(0, "0,1"), wn(0, "0,2"), ma(1, "0,3")])).toEqual({ wn: 0.3, ma: 0.3, balanced: true });
  });
});

describe("FORMULARZ", () => {
  const cells = { type: "FORMULARZ", options: "Numer faktury::FV 12/2027\nKwota netto::1000\nRodzaj kosztu::Materiały|*Usługi obce|Podatki" };
  const s = () => step<"form">(cells);
  it("czyta pola do wpisania i do wyboru", () => {
    expect(s().fields).toEqual([
      { label: "Numer faktury", options: [], expected: "FV 12/2027" },
      { label: "Kwota netto", options: [], expected: "1000" },
      { label: "Rodzaj kosztu", options: ["Materiały", "Usługi obce", "Podatki"], expected: "Usługi obce" },
    ]);
    expect(errors({ ...cells, options: "Numer::1\nRodzaj::A|B" })).toContain("*");
    expect(errors({ ...cells, options: "Numer::1" })).toContain("2 pola");
  });
  it("kwoty porównuje jako liczby, teksty bez wielkości liter i spacji", () => {
    expect(isComplete(s(), { fields: ["fv12/2027", "", "Usługi obce"] })).toBe(false);
    expect(evaluate(s(), { fields: ["fv12/2027", "1 000,00 zł", "Usługi obce"] }).good).toBe(true);
    expect(evaluate(s(), { fields: ["FV 12/2027", "1230", "Usługi obce"] }).text).toContain("2 z 3");
  });
});

describe("zdjęcie przy pytaniu", () => {
  const q = { type: "PRAWDA_FAŁSZ", correct: "PRAWDA" };
  it("dokleja materiał do kroku, a bez niego nic nie zmienia", () => {
    expect(step({ ...q, material: "/nauka/faktura.svg", materialAlt: "Faktura" }).material).toEqual({ kind: "image", src: "/nauka/faktura.svg", alt: "Faktura" });
    expect(step(q).material).toBeUndefined();
  });
  it("zdjęcie z Dysku idzie przez trasę z uprawnieniami", () => {
    expect(step({ ...q, material: "https://drive.google.com/file/d/1234567890abc/view" }).material).toMatchObject({ kind: "image", src: "/api/material/step/L%3A1" });
  });
  it("zły link nie chowa lekcji, tylko ostrzega", () => {
    const c = build({ ...q, material: "zdjęcie.jpg" });
    expect(c.modules).toHaveLength(1);
    expect(c.issues).toContainEqual(expect.objectContaining({ level: "warning", message: expect.stringContaining("materiał") }));
  });
});
