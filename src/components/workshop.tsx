"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CodeError, useCodeRunner } from "@/components/use-code-runner";
import { checkOutput, checkPage, previewDocument, type CodeBlock, type RunResult } from "@/lib/domain/code-runner";
import type { Step } from "@/lib/domain/modules";

// Pracownia: skrypt, który się uruchamia, i strona z podglądem na żywo.
// Klocki wstawiają gotowe fragmenty kodu, żeby dało się pisać także na telefonie.

type Of<K extends Step["kind"]> = Extract<Step, { kind: K }>;
interface Props<K extends Step["kind"]> {
  step: Of<K>;
  locked: boolean;
  onFinish: (solved: boolean) => void;
}

const ATTEMPTS_BEFORE_SOLUTION = 2;
const SCRIPT_KEYS = ['"', "(", ")", "{", "}", "[", "]", "=", "+", ";"];
const PAGE_KEYS = ["<", ">", "/", '"', "=", "{", "}", ":", ";"];

const CHIP =
  "inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border-2 px-3 text-sm font-bold focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]";

function Editor({ label, value, blocks, keys, locked, onChange }: { label: string; value: string; blocks: CodeBlock[]; keys: string[]; locked: boolean; onChange: (v: string) => void }) {
  const id = useId();
  const area = useRef<HTMLTextAreaElement>(null);
  /** Gdzie postawić kursor po wstawieniu klocka. */
  const caret = useRef<number | null>(null);
  /** Zanim ktoś stuknie w edytor, przeglądarka trzyma kursor na początku, a pisać trzeba pod gotowym kodem. */
  const visited = useRef(false);

  useEffect(() => {
    if (caret.current === null) return;
    area.current?.focus();
    area.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [value]);

  function insert(text: string, wholeLine: boolean) {
    const from = visited.current ? (area.current?.selectionStart ?? value.length) : value.length;
    const to = visited.current ? (area.current?.selectionEnd ?? from) : from;
    let before = value.slice(0, from);
    let after = value.slice(to);
    let piece = text;
    if (wholeLine) {
      const indent = before.split("\n").pop()!.match(/^\s*/)![0];
      piece = text.split("\n").join(`\n${indent}`);
      if (before.split("\n").pop()!.trim()) before += `\n${indent}`;
      if (after && !after.startsWith("\n")) after = `\n${after}`;
    }
    // Kursor od razu tam, gdzie zwykle się pisze: w pustym cudzysłowie, nawiasie albo znaczniku.
    // Bez lookbehind w wyrażeniu, bo starsze Safari go nie zna.
    const hole = wholeLine ? piece.search(/""|\(\)|><\//) : -1;
    caret.current = before.length + (hole >= 0 ? hole + 1 : piece.length);
    onChange(before + piece + after);
  }

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-sm font-bold text-muted">{label}</label>
      {!locked && blocks.length > 0 && (
        <div role="group" aria-label="Klocki z kodem" className="flex flex-wrap gap-2">
          {blocks.map((b) => (
            <button key={b.label} type="button" onClick={() => insert(b.code, true)} className={`${CHIP} border-brand/25 bg-brand-soft text-brand hover:border-brand`}>
              + {b.label}
            </button>
          ))}
        </div>
      )}
      <textarea
        id={id}
        ref={area}
        value={value}
        onFocus={() => {
          visited.current = true;
        }}
        onChange={(e) => onChange(e.target.value)}
        readOnly={locked}
        rows={Math.max(8, value.split("\n").length + 1)}
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        autoComplete="off"
        wrap="off"
        className="w-full resize-y overflow-x-auto rounded-2xl border-2 border-line bg-surface p-4 font-mono text-base leading-relaxed"
      />
      {!locked && (
        <div role="group" aria-label="Znaki" className="flex flex-wrap gap-1.5">
          {keys.map((k) => (
            <button key={k} type="button" onClick={() => insert(k, false)} className={`${CHIP} min-w-11 border-line bg-surface font-mono`}>
              {k}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Solution({ code }: { code: string }) {
  const box = useRef<HTMLElement>(null);
  // Panel z oceną zasłania dół ekranu, więc rozwiązanie przewijamy na widok.
  useEffect(() => box.current?.scrollIntoView({ block: "start" }), []);
  return (
    <section ref={box} className="card flex scroll-mt-4 flex-col gap-2 p-4">
      <h2 className="text-sm font-bold">Przykładowe rozwiązanie</h2>
      <pre className="overflow-x-auto text-sm leading-relaxed"><code>{code}</code></pre>
    </section>
  );
}

function BottomBar({ children, reveal }: { children: React.ReactNode; reveal: (() => void) | null }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-line bg-surface pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto flex max-w-md flex-col gap-2 px-4 pt-4">
        {children}
        {reveal && (
          <button type="button" className="min-h-11 cursor-pointer text-sm font-bold text-brand" onClick={reveal}>
            Pokaż rozwiązanie
          </button>
        )}
      </div>
    </div>
  );
}

export function ScriptExercise({ step, locked, onFinish }: Props<"script">) {
  const [code, setCode] = useState(step.starter);
  const [result, setResult] = useState<RunResult | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const runner = useCodeRunner();
  const free = step.output.length === 0;
  const done = !!result && !result.error && checkOutput(result.logs, step.output);
  const loose = step.output.some((l) => l.startsWith("~"));

  function start() {
    runner.start(code, [], (r) => {
      setResult(r);
      setAttempts((n) => n + 1);
      if (!free && !r.error && checkOutput(r.logs, step.output)) onFinish(true);
    });
  }

  return (
    <>
      <div className="flex flex-col gap-4">
        <Editor label="Twój skrypt (JavaScript)" value={code} blocks={step.blocks} keys={SCRIPT_KEYS} locked={locked} onChange={setCode} />
        <section aria-label="Ekran" className="overflow-hidden rounded-2xl bg-brand text-white">
          <h2 className="border-b border-white/20 px-4 py-2 text-sm font-bold">Ekran</h2>
          <div role="status" className="min-h-20 px-4 py-3 font-mono text-sm leading-relaxed">
            {!result ? (
              <p>Uruchom skrypt, a zobaczysz tu, co wypisał.</p>
            ) : result.logs.length > 0 ? (
              <pre className="whitespace-pre-wrap break-words">{result.logs.join("\n")}</pre>
            ) : (
              !result.error && <p>Skrypt zadziałał, ale nic nie wypisał. Dodaj console.log.</p>
            )}
          </div>
        </section>
        {result?.error && <CodeError error={result.error} />}
        {result && !result.error && !done && result.logs.length > 0 && (
          <section className="card flex flex-col gap-2 p-4 text-sm">
            <h2 className="font-bold">{loose ? "Na ekranie brakuje jeszcze czegoś z tej listy" : "To jeszcze nie to. Na ekranie ma być:"}</h2>
            <pre className="whitespace-pre-wrap break-words font-mono">{step.output.map((l) => l.replace(/^~/, "")).join("\n")}</pre>
          </section>
        )}
        {revealed && <Solution code={step.solution} />}
      </div>
      {runner.frame}
      {!locked && (
        <BottomBar
          reveal={
            attempts >= ATTEMPTS_BEFORE_SOLUTION && !done && !runner.running
              ? () => {
                  setRevealed(true);
                  onFinish(false);
                }
              : null
          }
        >
          <button className={free && done ? "btn-quiet" : "btn"} onClick={start} disabled={runner.running}>
            {runner.running ? "Uruchamiam…" : free && done ? "Uruchom jeszcze raz" : "Uruchom skrypt"}
          </button>
          {free && done && (
            <button className="btn" onClick={() => onFinish(true)} disabled={runner.running}>
              Gotowe
            </button>
          )}
        </BottomBar>
      )}
    </>
  );
}

export function PageExercise({ step, locked, onFinish }: Props<"page">) {
  const [code, setCode] = useState(step.starter);
  /** null do pierwszego sprawdzenia w przeglądarce: serwer nie ma parsera HTML. */
  const [met, setMet] = useState<boolean[] | null>(null);
  const [shown, setShown] = useState(step.starter);
  const [revealed, setRevealed] = useState(false);

  // Podgląd odświeża się po chwili bez pisania, żeby nie migał przy każdej literze.
  useEffect(() => {
    const timer = setTimeout(() => {
      setShown(code);
      setMet(checkPage(new DOMParser().parseFromString(code, "text/html"), step.rules));
    }, 300);
    return () => clearTimeout(timer);
  }, [code, step.rules]);

  const ready = !!met && met.every(Boolean) && shown === code;

  return (
    <>
      <div className="flex flex-col gap-4">
        <Editor label="Kod strony (HTML i CSS)" value={code} blocks={step.blocks} keys={PAGE_KEYS} locked={locked} onChange={setCode} />
        <section aria-label="Podgląd strony" className="overflow-hidden rounded-2xl border-2 border-line bg-surface">
          <h2 className="flex items-center gap-1.5 border-b-2 border-line bg-brand-soft px-3 py-2 text-sm font-bold text-brand">
            <span aria-hidden className="flex gap-1">
              <span className="h-2.5 w-2.5 rounded-full bg-brand/30" />
              <span className="h-2.5 w-2.5 rounded-full bg-brand/30" />
              <span className="h-2.5 w-2.5 rounded-full bg-brand/30" />
            </span>
            Tak wygląda Twoja strona
          </h2>
          <iframe sandbox="" srcDoc={previewDocument(shown)} title="Podgląd Twojej strony" className="block h-72 w-full bg-white" />
        </section>
        <section aria-label="Co ma być na stronie" className="card flex flex-col gap-2 p-4 text-sm">
          <h2 className="font-bold">Co ma być na stronie</h2>
          <ul className="flex flex-col gap-1.5">
            {step.rules.map((r, i) => (
              <li key={i} className={met?.[i] ? "font-bold text-success" : ""}>
                {met?.[i] ? "✓ Jest: " : "○ Brakuje: "}
                {r.label}
              </li>
            ))}
          </ul>
        </section>
        {revealed && <Solution code={step.solution} />}
      </div>
      {!locked && (
        <BottomBar
          reveal={
            ready
              ? null
              : () => {
                  setRevealed(true);
                  onFinish(false);
                }
          }
        >
          <button className="btn" onClick={() => onFinish(true)} disabled={!ready}>
            Gotowe
          </button>
        </BottomBar>
      )}
    </>
  );
}
