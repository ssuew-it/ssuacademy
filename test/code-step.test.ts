import { describe, expect, it } from "vitest";
import { CODE_LINE_LIMIT, parseCodeTests, runnerDocument, splitCode, WORKER_SOURCE, type RunResult } from "../src/lib/domain/code-runner.ts";
import { introFor } from "../src/lib/domain/lesson-reactions.ts";
import { buildCatalog } from "../src/lib/domain/modules.ts";
import { emptyRow } from "../src/lib/repo/repository.ts";

/** Uruchamia źródło workera tak jak przeglądarka, tylko z podstawionym `self`. */
function run(code: string, tests: string): RunResult {
  let out: RunResult | null = null;
  const self: { onmessage?: (e: { data: unknown }) => void; postMessage: (m: RunResult) => void } = {
    postMessage: (m) => {
      out = m;
    },
  };
  new Function("self", WORKER_SOURCE)(self);
  self.onmessage!({ data: { code, tests: parseCodeTests(tests).tests } });
  return out!;
}

describe("parseCodeTests", () => {
  it("czyta wywołanie i oczekiwany wynik z każdej linii", () => {
    expect(parseCodeTests('suma(2, 3) => 5\n\npowitaj("Ola") => "Cześć, Ola!"')).toEqual({
      tests: [
        { call: "suma(2, 3)", expected: 5 },
        { call: 'powitaj("Ola")', expected: "Cześć, Ola!" },
      ],
      errors: [],
    });
  });
  it("dzieli na ostatnim =>, bo wywołanie może zawierać funkcję strzałkową", () => {
    expect(parseCodeTests("[1, 2].map((x) => x * 2) => [2, 4]").tests).toEqual([{ call: "[1, 2].map((x) => x * 2)", expected: [2, 4] }]);
  });
  it("zgłasza brak testów, brak strzałki i wynik, który nie jest JSON-em", () => {
    expect(parseCodeTests("").errors).toHaveLength(1);
    expect(parseCodeTests("suma(1)").errors[0]).toContain("test 1");
    expect(parseCodeTests("suma(1) => jeden").errors[0]).toContain("test 1");
  });
});

describe("worker z kodem uczestnika", () => {
  const T = "suma(2, 3) => 5\nsuma(-1, 1) => 0";
  it("zalicza poprawny kod", () => {
    expect(run("function suma(a, b) { return a + b; }", T)).toMatchObject({ error: null, tests: [{ ok: true }, { ok: true }] });
  });
  it("pokazuje, co kod zwrócił, gdy test nie przechodzi", () => {
    expect(run("function suma(a, b) { return a - b; }", T).tests[0]).toEqual({ ok: false, got: "-1" });
    expect(run("function suma(a, b) { a + b; }", T).tests[0]).toEqual({ ok: false, got: "undefined" });
  });
  it("błąd w jednym teście nie zatrzymuje pozostałych", () => {
    const r = run("function f(x) { return x.length; }", 'f(null) => 0\nf("ab") => 2');
    expect(r.tests[0].ok).toBe(false);
    expect(r.tests[0].got).toContain("TypeError");
    expect(r.tests[1].ok).toBe(true);
  });
  it("błąd składni zgłasza raz, bez wyników testów", () => {
    const r = run("function suma(a, b { return a + b; }", T);
    expect(r.error).toContain("SyntaxError");
    expect(r.tests).toEqual([]);
  });
  it("porównuje tablice i obiekty po zawartości, bez względu na kolejność kluczy", () => {
    expect(run("const f = () => ({ b: [1, 2], a: 1 });", 'f() => {"a": 1, "b": [1, 2]}').tests[0].ok).toBe(true);
    expect(run("const f = () => [1, 2, 3];", "f() => [1, 2]").tests[0].ok).toBe(false);
    expect(run('const f = () => "5";', "f() => 5").tests[0].ok).toBe(false);
  });
  it("zbiera console.log z limitem linii", () => {
    expect(run('console.log("a", 1, [2]); const f = () => 1;', "f() => 1").logs).toEqual(["a 1 [2]"]);
    expect(run("for (let i = 0; i < 500; i++) console.log(i); const f = () => 1;", "f() => 1").logs).toHaveLength(CODE_LINE_LIMIT);
  });
  it("komentarz na końcu kodu nie psuje uruchomienia", () => {
    expect(run("const f = () => 1; // koniec", "f() => 1").tests[0].ok).toBe(true);
  });
});

describe("runnerDocument", () => {
  it("odcina sieć i nie da się z niego wyjść znacznikiem script", () => {
    const html = runnerDocument();
    expect(html).toContain("default-src 'none'");
    expect(html.match(/<\/script>/g)).toHaveLength(1);
  });
});

describe("krok KOD", () => {
  const cat = (o: Record<string, string>) =>
    buildCatalog(
      [{ ...emptyRow("modules"), id: "M", title: "M", active: "TRUE" }],
      [{ ...emptyRow("lessons"), id: "L", moduleId: "M", title: "L", active: "TRUE" }],
      [{ ...emptyRow("steps"), lessonId: "L", order: "1", type: "KOD", body: "Napisz sumę.", options: "function suma(a, b) {\n}\n===\nfunction suma(a, b) {\n  return a + b;\n}", correct: "suma(1, 2) => 3", ...o }],
    );
  it("rozdziela kod startowy i wzór", () => {
    expect(splitCode("a\n===\nb")).toEqual({ starter: "a", solution: "b" });
    const c = cat({});
    expect(c.issues).toEqual([]);
    expect(c.modules[0].lessons[0].questions).toBe(1);
    expect(c.modules[0].lessons[0].steps[0]).toMatchObject({ kind: "code", starter: "function suma(a, b) {\n}", tests: [{ call: "suma(1, 2)", expected: 3 }] });
  });
  it("zgłasza brak wzoru i zły test", () => {
    expect(cat({ options: "function suma() {}" }).issues.map((i) => i.message).join()).toContain("===");
    expect(cat({ correct: "suma(1, 2)" }).issues.map((i) => i.message).join()).toContain("test 1");
  });
  it("Nastukan ma dla niego własną wskazówkę", () => {
    expect(introFor({ kind: "code", index: 1, total: 5 }).text).toContain("kod");
  });
});
