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
