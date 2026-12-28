"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { CODE_STARTUP_MS, CODE_TIMEOUT_MS, runnerDocument, type RunResult } from "@/lib/domain/code-runner";
import type { Step } from "@/lib/domain/modules";

type CodeStep = Extract<Step, { kind: "code" }>;

const ATTEMPTS_BEFORE_SOLUTION = 2;

const show = (v: unknown) => JSON.stringify(v);

/** Edytor z testami. Nieudany test nic nie kosztuje, dopiero podejrzenie rozwiązania liczy się jako pomyłka. */
export function CodeExercise({ step, locked, onFinish }: { step: CodeStep; locked: boolean; onFinish: (solved: boolean) => void }) {
  const [code, setCode] = useState(step.starter);
  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const run = useRef(0);
  const solution = useRef<HTMLElement>(null);
  const stop = useRef<(() => void) | null>(null);
  const editorId = useId();
  const doc = useMemo(() => runnerDocument(), []);

  useEffect(() => () => stop.current?.(), []);

  // Panel z oceną zasłania dół ekranu, więc rozwiązanie przewijamy na widok.
  useEffect(() => {
    if (revealed) solution.current?.scrollIntoView({ block: "start" });
  }, [revealed]);

  function start() {
    stop.current?.();
    const id = ++run.current;
    setRunning(true);

    function finish(r: RunResult) {
      stop.current?.();
      setRunning(false);
      setResult(r);
      setAttempts((n) => n + 1);
      if (!r.error && r.tests.length === step.tests.length && r.tests.every((t) => t.ok)) onFinish(true);
    }
    function onMessage(e: MessageEvent) {
      if (e.source !== frame.current?.contentWindow || e.data?.id !== id) return;
      finish(e.data as RunResult);
    }
    // Zapas na wypadek, gdyby sama ramka nie odpowiedziała.
    const timer = setTimeout(() => finish({ error: "Kod się nie uruchomił. Spróbuj jeszcze raz.", tests: [], logs: [] }), CODE_STARTUP_MS + CODE_TIMEOUT_MS + 1000);
    window.addEventListener("message", onMessage);
    stop.current = () => {
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      stop.current = null;
    };
    // Ramka z sandboxem ma pusty origin, więc nie da się podać konkretnego adresata.
    frame.current?.contentWindow?.postMessage({ id, code, tests: step.tests }, "*");
  }

  const passed = result?.tests.filter((t) => t.ok).length ?? 0;

  return (
    <>
      <div className="flex flex-col gap-3">
        <label htmlFor={editorId} className="text-sm font-bold text-muted">Twój kod (JavaScript)</label>
        <textarea
          id={editorId}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          readOnly={locked}
          rows={Math.max(7, code.split("\n").length + 1)}
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          wrap="off"
          className="w-full resize-y overflow-x-auto rounded-2xl border-2 border-line bg-surface p-4 font-mono text-base leading-relaxed"
        />
        <section className="card flex flex-col gap-2 p-4" aria-label="Testy">
          <p role="status" className="text-sm font-bold">
            {result && !result.error ? `Testy: ${passed} z ${step.tests.length}` : "Testy, które kod musi przejść"}
          </p>
          {result?.error && (
            <p className="break-words text-sm font-semibold text-red-900">
              {result.error.startsWith("SyntaxError") && "Komputer nie rozumie zapisu. Sprawdź nawiasy, przecinki i cudzysłowy. "}
              {result.error}
            </p>
          )}
          <ul className="flex flex-col gap-2 text-sm">
            {step.tests.map((t, i) => {
              const r = result?.tests[i];
              return (
                <li key={i} className="break-words">
                  <span className="font-bold">{r ? (r.ok ? "✓ Działa: " : "✗ Jeszcze nie: ") : ""}</span>
                  <code>{t.call}</code> ma dać <code>{show(t.expected)}</code>
                  {r && !r.ok && <span className="block text-muted">Twój kod dał: <code>{r.got}</code></span>}
                </li>
              );
            })}
          </ul>
          {result && result.logs.length > 0 && (
            <pre className="overflow-x-auto border-t-2 border-line pt-2 text-xs" aria-label="Wynik console.log">{result.logs.join("\n")}</pre>
          )}
        </section>
        {revealed && (
          <section ref={solution} className="card flex flex-col gap-2 p-4">
            <h2 className="text-sm font-bold">Przykładowe rozwiązanie</h2>
            <pre className="overflow-x-auto text-sm leading-relaxed"><code>{step.solution}</code></pre>
          </section>
        )}
      </div>
      <iframe ref={frame} hidden sandbox="allow-scripts" srcDoc={doc} title="Uruchamianie kodu" />
      {!locked && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-line bg-surface pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto flex max-w-md flex-col gap-2 px-4 pt-4">
            <button className="btn" onClick={start} disabled={running}>{running ? "Sprawdzam…" : "Uruchom testy"}</button>
            {attempts >= ATTEMPTS_BEFORE_SOLUTION && (
              <button
                className="min-h-11 cursor-pointer text-sm font-bold text-brand"
                disabled={running}
                onClick={() => {
                  setRevealed(true);
                  onFinish(false);
                }}
              >
                Pokaż rozwiązanie
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
