// Zadania z kodem (krok KOD): testy z arkusza i uruchamianie JavaScriptu uczestnika.
// Kod działa wyłącznie w jego przeglądarce: worker w ramce z sandboxem, bez sieci i bez
// dostępu do sesji. Serwer nigdy go nie wykonuje.

export interface CodeTest {
  call: string;
  /** Oczekiwany wynik, zapisany w arkuszu jako JSON. */
  expected: unknown;
}

export interface RunResult {
  /** Błąd, przez który testy w ogóle nie ruszyły (składnia, limit czasu). */
  error: string | null;
  tests: { ok: boolean; got: string }[];
  logs: string[];
}

export const CODE_TIMEOUT_MS = 2000;
/** Ile czekamy, aż przeglądarka przygotuje worker. Wolny telefon to nie błąd w kodzie. */
export const CODE_STARTUP_MS = 8000;
export const CODE_LINE_LIMIT = 20;

/** Jeden test na linię: `wywołanie => wynik`. */
export function parseCodeTests(raw: string): { tests: CodeTest[]; errors: string[] } {
  const lines = raw.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return { tests: [], errors: ["`poprawna` musi zawierać co najmniej jeden test, np. suma(2, 3) => 5"] };
  const tests: CodeTest[] = [];
  const errors: string[] = [];
  lines.forEach((line, i) => {
    const at = line.lastIndexOf("=>");
    const call = at < 0 ? "" : line.slice(0, at).trim();
    try {
      if (!call) throw new Error();
      tests.push({ call, expected: JSON.parse(line.slice(at + 2)) });
    } catch {
      errors.push(`test ${i + 1}: wpisz wywołanie => wynik, a tekst w wyniku ujmij w cudzysłów`);
    }
  });
  return { tests, errors };
}

/** Kod startowy i wzór rozdziela linia `===`. */
export function splitCode(raw: string): { starter: string; solution: string } {
  const [starter, ...rest] = raw.replace(/\r\n/g, "\n").split(/^===[ \t]*$/m);
  return { starter: starter.trimEnd(), solution: rest.join("===").trim() };
}

export interface CodeBlock {
  label: string;
  code: string;
}

/** Klocki do wstawiania: linia `Nazwa::kod`, a kolejne linie bez `::` należą do tego samego klocka. */
export function splitBlocks(raw: string): CodeBlock[] {
  const blocks: CodeBlock[] = [];
  for (const line of raw.replace(/\r\n/g, "\n").split("\n")) {
    const at = line.indexOf("::");
    if (at > 0) blocks.push({ label: line.slice(0, at).trim(), code: line.slice(at + 2) });
    else if (blocks.length) blocks[blocks.length - 1].code += `\n${line}`;
  }
  return blocks.map((b) => ({ ...b, code: b.code.trimEnd() }));
}

/** Kod startowy, wzór i klocki, rozdzielone liniami `===`. */
export function splitWorkshop(raw: string): { starter: string; solution: string; blocks: CodeBlock[] } {
  const [starter, solution = "", blocks = ""] = raw.replace(/\r\n/g, "\n").split(/^===[ \t]*$/m);
  return { starter: starter.trimEnd(), solution: solution.trim(), blocks: splitBlocks(blocks.trim()) };
}

/**
 * Czy skrypt wypisał to, co trzeba. Linie muszą się zgadzać co do jednej, chyba że wzór
 * używa `~tekst`: wtedy wystarczy, że ten tekst jest gdzieś w wyniku.
 */
export function checkOutput(logs: string[], expected: string[]): boolean {
  const lines = logs.join("\n").split("\n").map((l) => l.trimEnd()).filter((l) => l.trim());
  if (expected.length === 0) return lines.length > 0;
  if (!expected.some((e) => e.startsWith("~"))) return lines.length === expected.length && lines.every((l, i) => l === expected[i]);
  const all = lines.join("\n").toLowerCase();
  return expected.every((e) => (e.startsWith("~") ? all.includes(e.slice(1).trim().toLowerCase()) : lines.includes(e)));
}

/** Wymaganie wobec strony: znacznik (selektor CSS) albo właściwość w stylach. */
export interface PageRule {
  selector?: string;
  css?: string;
  min: number;
  label: string;
}

/** Jedno wymaganie na linię: `h1 => nagłówek`, `li x3 => trzy punkty`, `css:color => kolor tekstu`. */
export function parsePageRules(raw: string): { rules: PageRule[]; errors: string[] } {
  const lines = raw.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return { rules: [], errors: ["`poprawna` to co najmniej jedno wymaganie, np. h1 => nagłówek"] };
  const rules: PageRule[] = [];
  const errors: string[] = [];
  lines.forEach((line, i) => {
    const at = line.lastIndexOf("=>");
    const target = at < 0 ? "" : line.slice(0, at).trim();
    const label = at < 0 ? "" : line.slice(at + 2).trim();
    if (!target || !label) {
      errors.push(`wymaganie ${i + 1}: wpisz znacznik => opis, np. h1 => nagłówek`);
      return;
    }
    if (target.startsWith("css:")) rules.push({ css: target.slice(4).trim(), min: 1, label });
    else {
      const m = target.match(/^(.*?)(?:\s+x(\d+))?$/)!;
      rules.push({ selector: m[1], min: Number(m[2] ?? 1), label });
    }
  });
  return { rules, errors };
}

/** Tyle z dokumentu HTML potrzebuje sprawdzanie, żeby dało się je testować bez przeglądarki. */
export interface PageLike {
  querySelectorAll(selector: string): ArrayLike<{ textContent: string | null; tagName: string; getAttribute?(name: string): string | null }>;
}

const NO_TEXT_NEEDED = new Set(["IMG", "INPUT", "HR", "BR", "VIDEO", "SVG"]);

export function checkPage(doc: PageLike, rules: PageRule[]): boolean[] {
  return rules.map((rule) => {
    try {
      if (rule.css) {
        const styles = Array.from(doc.querySelectorAll("style"), (e) => e.textContent ?? "");
        const inline = Array.from(doc.querySelectorAll("[style]"), (e) => e.getAttribute?.("style") ?? "");
        return new RegExp(`(^|[;{\\s])${rule.css}[\\w-]*\\s*:\\s*[^;}\\s]`, "i").test([...styles, ...inline].join(";"));
      }
      const filled = Array.from(doc.querySelectorAll(rule.selector!)).filter((e) => NO_TEXT_NEEDED.has(e.tagName.toUpperCase()) || e.textContent?.trim());
      return filled.length >= rule.min;
    } catch {
      return false;
    }
  });
}

/** Podgląd strony uczestnika. Ramka ma pusty sandbox, a zasady poniżej odcinają też sieć. */
export function previewDocument(html: string): string {
  return `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><style>body{font-family:system-ui,sans-serif;margin:16px;line-height:1.5}</style>${html}`;
}

export const WORKER_SOURCE = `
self.onmessage = function (event) {
  var code = event.data.code;
  var tests = event.data.tests;
  var logs = [];
  function show(value) {
    if (typeof value === "function") return "[funkcja]";
    if (typeof value === "number" || value === undefined) return String(value);
    try { var json = JSON.stringify(value); return json === undefined ? String(value) : json; } catch (e) { return String(value); }
  }
  function same(a, b) {
    if (a === b) return true;
    if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    var keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every(function (k) {
      return Object.prototype.hasOwnProperty.call(b, k) && same(a[k], b[k]);
    });
  }
  function log() {
    if (logs.length >= ${CODE_LINE_LIMIT}) return;
    logs.push(Array.prototype.map.call(arguments, function (v) { return typeof v === "string" ? v : show(v); }).join(" ").slice(0, 300));
  }
  var fakeConsole = { log: log, info: log, warn: log, error: log };
  var calls;
  try {
    var body = '"use strict";\\n' + code + "\\n;return [" + tests.map(function (t) { return "function () { return (" + t.call + "); }"; }).join(",") + "];";
    calls = new Function("console", body)(fakeConsole);
  } catch (e) {
    self.postMessage({ error: String(e), tests: [], logs: logs });
    return;
  }
  var results = tests.map(function (t, i) {
    try {
      var got = calls[i]();
      return { ok: same(got, t.expected), got: show(got).slice(0, 300) };
    } catch (e) {
      return { ok: false, got: String(e).slice(0, 300) };
    }
  });
  self.postMessage({ error: null, tests: results, logs: logs });
};
self.postMessage({ ready: true });
`;

/** Dokument ramki: przyjmuje { id, code, tests } i odsyła { id, ...RunResult }. */
export function runnerDocument(): string {
  const source = JSON.stringify(WORKER_SOURCE).replace(/</g, "\\u003c");
  return `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:"><script>
var url = URL.createObjectURL(new Blob([${source}], { type: "text/javascript" }));
window.onmessage = function (event) {
  if (event.source !== window.parent) return;
  var id = event.data.id;
  var worker, timer;
  function reply(result) {
    clearTimeout(timer);
    if (worker) worker.terminate();
    window.parent.postMessage(Object.assign({ id: id }, result), "*");
  }
  function fail(message) { reply({ error: message, tests: [], logs: [] }); }
  try {
    worker = new Worker(url);
  } catch (e) {
    fail("Ta przeglądarka nie pozwala uruchomić kodu.");
    return;
  }
  timer = setTimeout(function () { fail("Przeglądarka nie zdążyła się przygotować. Uruchom testy jeszcze raz."); }, ${CODE_STARTUP_MS});
  worker.onmessage = function (e) {
    if (!e.data.ready) { reply(e.data); return; }
    clearTimeout(timer);
    timer = setTimeout(function () { fail("Kod działał za długo. Sprawdź, czy pętla ma koniec."); }, ${CODE_TIMEOUT_MS});
    worker.postMessage({ code: event.data.code, tests: event.data.tests });
  };
  worker.onerror = function () { fail("Ta przeglądarka nie pozwala uruchomić kodu."); };
};
</script>`;
}
