"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { OfficeForm, Posting } from "@/components/office-inputs";
import type { Step } from "@/lib/domain/modules";
import { hits, shuffledIndexes, type Answer } from "@/lib/domain/step-answers";

// Pola odpowiedzi w lekcji inne niż wybór jednej opcji. Wszystko działa stuknięciem
// i klawiaturą, bez przeciągania. Po sprawdzeniu (`locked`) pokazują, co było dobrze.

type Of<K extends Step["kind"]> = Extract<Step, { kind: K }>;
interface Props<K extends Step["kind"]> {
  step: Of<K>;
  answer: Answer | null;
  locked: boolean;
  onAnswer: (a: Answer | null) => void;
}

const FOCUS =
  "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)] has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]";
const TILE = `flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left font-bold ${FOCUS}`;
const IDLE = "border-line bg-surface shadow-[0_3px_0_0_var(--line)]";
const PICKED = "border-brand bg-brand-soft text-brand shadow-[0_3px_0_0_var(--brand)]";
const RIGHT = "border-success bg-success-soft";
const WRONG = "border-accent-deep bg-[#fff6d6]";
const FIELD = `min-h-14 w-full rounded-2xl border-2 border-line bg-surface px-4 py-3 text-lg font-bold ${FOCUS}`;

const list = (a: Answer | null): number[] => (Array.isArray(a) ? a : []);
const string = (a: Answer | null): string => (typeof a === "string" ? a : "");
const code = (text: string) => /^\s{2,}|[{};=]$/.test(text);

export function StepInput(p: { step: Step; answer: Answer | null; locked: boolean; onAnswer: (a: Answer | null) => void; onSubmit: () => void }) {
  const { step } = p;
  switch (step.kind) {
    case "multi":
      return <Multi {...p} step={step} />;
    case "spot":
      return <Spot {...p} step={step} />;
    case "order":
      return <Order {...p} step={step} />;
    case "match":
      return <Match {...p} step={step} />;
    case "gaps":
      return <Gaps {...p} step={step} />;
    case "number":
    case "input":
      return <Field {...p} step={step} />;
    case "open":
      return <Open {...p} step={step} />;
    case "posting":
      return <Posting {...p} step={step} />;
    case "form":
      return <OfficeForm {...p} step={step} />;
    default:
      return null;
  }
}

function toggle(answer: Answer | null, i: number): number[] {
  const now = list(answer);
  return now.includes(i) ? now.filter((n) => n !== i) : [...now, i];
}

/** Dopisek po sprawdzeniu. Kolor nigdy nie jest jedyną informacją. */
function markOf(correct: boolean, picked: boolean): string {
  if (correct) return picked ? "✓ dobrze" : "✓ tego zabrakło";
  return picked ? "✗ to nie to" : "";
}

function Multi({ step, answer, locked, onAnswer }: Props<"multi">) {
  return (
    <fieldset className="flex flex-col gap-2.5" disabled={locked}>
      <legend className="mb-2 text-sm font-bold text-muted">Zaznacz wszystkie dobre odpowiedzi</legend>
      {step.options.map((label, i) => {
        const picked = list(answer).includes(i);
        const mark = locked ? markOf(step.correct.includes(i), picked) : "";
        const tone = mark ? (step.correct.includes(i) ? RIGHT : WRONG) : picked && !locked ? PICKED : IDLE;
        return (
          <label key={i} className={`${TILE} ${locked ? "" : "cursor-pointer"} ${tone}`}>
            <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--brand)]" checked={picked} onChange={() => onAnswer(toggle(answer, i))} />
            <span>
              {label}
              {mark && <span className="block text-sm">{mark}</span>}
            </span>
          </label>
        );
      })}
    </fieldset>
  );
}

function Spot({ step, answer, locked, onAnswer }: Props<"spot">) {
  return (
    <fieldset disabled={locked} className="flex flex-col">
      <legend className="mb-2 text-sm font-bold text-muted">Stuknij linijki, w których jest błąd</legend>
      <div className="overflow-hidden rounded-2xl border-2 border-line bg-surface">
        {step.lines.map((line, i) => {
          const picked = list(answer).includes(i);
          const mark = locked ? markOf(step.correct.includes(i), picked) : "";
          const tone = mark ? (step.correct.includes(i) ? "bg-success-soft" : "bg-[#fff6d6]") : picked && !locked ? "bg-brand-soft text-brand" : "";
          return (
            <label
              key={i}
              className={`flex min-h-11 items-center gap-3 border-b border-line px-3 py-2 last:border-b-0 ${locked ? "" : "cursor-pointer"} ${tone} has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]`}
            >
              <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--brand)]" checked={picked} onChange={() => onAnswer(toggle(answer, i))} />
              <span className="min-w-0">
                <span className="whitespace-pre-wrap break-words font-mono text-sm">{line}</span>
                {mark && <span className="block text-sm font-bold">{mark}</span>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

function Order({ step, answer, locked, onAnswer }: Props<"order">) {
  const shuffled = useMemo(() => shuffledIndexes(step.items), [step.items]);
  const chosen = list(answer);
  const left = shuffled.filter((i) => !chosen.includes(i));
  const good = locked ? hits(step, answer) : [];
  const mono = step.items.some(code);
  const text = (i: number) => <span className={`min-w-0 break-words ${mono ? "whitespace-pre-wrap font-mono text-sm" : ""}`}>{step.items[i]}</span>;

  return (
    <div className="flex flex-col gap-4">
      <section aria-label="Twoja kolejność" className="flex flex-col gap-2">
        <h2 className="text-sm font-bold text-muted">Twoja kolejność</h2>
        {chosen.length === 0 && <p className="rounded-2xl border-2 border-dashed border-line px-4 py-4 text-sm text-muted">Stukaj elementy na dole od pierwszego do ostatniego.</p>}
        <ol className="flex flex-col gap-2">
          {chosen.map((i, place) => (
            <li key={i}>
              <button
                type="button"
                disabled={locked}
                onClick={() => onAnswer(chosen.filter((n) => n !== i))}
                aria-label={locked ? undefined : `${place + 1}. ${step.items[i]}. Cofnij na dół`}
                className={`${TILE} ${locked ? (good[place] ? RIGHT : WRONG) : `cursor-pointer ${PICKED}`}`}
              >
                <span className="shrink-0 tabular-nums">{place + 1}.</span>
                {text(i)}
                <span className="ml-auto shrink-0" aria-hidden={!locked}>
                  {locked ? (good[place] ? "✓" : "✗") : "↓"}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </section>
      {left.length > 0 && (
        <section aria-label="Do ułożenia" className="flex flex-col gap-2">
          <h2 className="text-sm font-bold text-muted">Do ułożenia</h2>
          {left.map((i) => (
            <button key={i} type="button" onClick={() => onAnswer([...chosen, i])} className={`${TILE} cursor-pointer ${IDLE}`}>
              {text(i)}
            </button>
          ))}
        </section>
      )}
      {locked && good.includes(false) && (
        <section className="card flex flex-col gap-2 p-4">
          <h2 className="font-extrabold">Dobra kolejność</h2>
          <ol className="flex flex-col gap-1.5">
            {step.items.map((_, i) => (
              <li key={i} className="flex gap-2">
                <span className="shrink-0 font-bold tabular-nums">{i + 1}.</span>
                {text(i)}
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

function setAt(answer: Answer | null, size: number, at: number, value: number): number[] {
  const next = Array.from({ length: size }, (_, i) => list(answer)[i] ?? -1);
  next[at] = value;
  return next;
}

function Match({ step, answer, locked, onAnswer }: Props<"match">) {
  const id = useId();
  const targets = useMemo(() => shuffledIndexes(step.targets), [step.targets]);
  const good = locked ? hits(step, answer) : [];
  // Przy kilku krótkich kategoriach widać je wszystkie naraz, przy dłuższej liście zostaje rozwijane pole.
  const chips = step.targets.length <= 3 && step.targets.every((t) => t.length <= 24);

  return (
    <div className="flex flex-col gap-3">
      {step.items.map((item, i) => {
        const value = list(answer)[i] ?? -1;
        return (
          <fieldset key={i} disabled={locked} className={`rounded-2xl border-2 p-4 ${locked ? (good[i] ? RIGHT : WRONG) : "border-line bg-surface"}`}>
            <legend className="sr-only">{item.text}</legend>
            <p id={`${id}-${i}`} className={`mb-2 break-words font-bold ${code(item.text) ? "whitespace-pre-wrap font-mono text-sm" : ""}`}>
              {item.text}
            </p>
            {chips ? (
              <div className="flex flex-wrap gap-2">
                {targets.map((t) => (
                  <label
                    key={t}
                    className={`inline-flex min-h-11 items-center rounded-xl border-2 px-3 py-2 text-sm font-bold ${locked ? "" : "cursor-pointer"} ${FOCUS} ${value === t ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface"}`}
                  >
                    <input type="radio" name={`${id}-${i}`} className="sr-only" checked={value === t} onChange={() => onAnswer(setAt(answer, step.items.length, i, t))} />
                    {step.targets[t]}
                  </label>
                ))}
              </div>
            ) : (
              <select
                aria-labelledby={`${id}-${i}`}
                value={value}
                onChange={(e) => onAnswer(setAt(answer, step.items.length, i, Number(e.target.value)))}
                className={`min-h-12 w-full rounded-xl border-2 border-line bg-surface px-3 text-base font-semibold ${FOCUS}`}
              >
                <option value={-1}>Wybierz…</option>
                {targets.map((t) => (
                  <option key={t} value={t}>
                    {step.targets[t]}
                  </option>
                ))}
              </select>
            )}
            {locked && <p className="mt-2 text-sm font-bold">{good[i] ? "✓ dobrze" : `✗ powinno być: ${step.targets[item.target]}`}</p>}
          </fieldset>
        );
      })}
    </div>
  );
}

function Gaps({ step, answer, locked, onAnswer }: Props<"gaps">) {
  const bank = useMemo(() => shuffledIndexes(step.bank), [step.bank]);
  const good = locked ? hits(step, answer) : [];
  const blocks = step.body.split("\n\n");
  // Numer pierwszej luki w każdym akapicie.
  const starts = blocks.map((_, b) => blocks.slice(0, b).join("").split("___").length - 1);

  const filled = (block: string, start: number) =>
    block.split("___").map((part, k) => {
      const gap = start + k - 1;
      if (k === 0) return <span key={k}>{part}</span>;
      return (
        <span key={k}>
          <select
            aria-label={`Luka ${gap + 1} z ${step.correct.length}`}
            disabled={locked}
            value={list(answer)[gap] ?? -1}
            onChange={(e) => onAnswer(setAt(answer, step.correct.length, gap, Number(e.target.value)))}
            className={`mx-1 inline-block min-h-11 max-w-full rounded-xl border-2 px-2 align-middle text-base font-bold ${FOCUS} ${
              locked ? (good[gap] ? RIGHT : WRONG) : "border-brand bg-brand-soft text-brand"
            }`}
          >
            <option value={-1}>…</option>
            {bank.map((i) => (
              <option key={i} value={i}>
                {step.bank[i]}
              </option>
            ))}
          </select>
          {locked && <strong className="mr-1 text-sm">{good[gap] ? "✓" : `✗ ${step.bank[step.correct[gap]]}`}</strong>}
          {part}
        </span>
      );
    });

  return (
    <section className="card flex flex-col gap-3 p-5 text-base leading-loose">
      {blocks.map((block, b) =>
        block.startsWith("```") ? (
          <pre key={b} className="whitespace-pre-wrap break-words rounded-xl bg-brand-soft p-3 text-sm leading-loose">
            <code>{filled(block.replace(/^```\n?|\n?```$/g, ""), starts[b])}</code>
          </pre>
        ) : (
          <p key={b} className="whitespace-pre-line">{filled(block, starts[b])}</p>
        ),
      )}
    </section>
  );
}

function Field({ step, answer, locked, onAnswer, onSubmit }: Props<"number" | "input"> & { onSubmit: () => void }) {
  const id = useId();
  const numeric = step.kind === "number";
  const unit = numeric ? step.unit : "";
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <label htmlFor={id} className="text-sm font-bold text-muted">
        {numeric ? "Twój wynik" : "Twoja odpowiedź"}
        {unit && <span className="sr-only"> ({unit})</span>}
      </label>
      <div className="flex items-center gap-3">
        <input
          id={id}
          value={string(answer)}
          onChange={(e) => onAnswer(e.target.value)}
          readOnly={locked}
          inputMode={numeric ? "decimal" : "text"}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={200}
          className={FIELD}
        />
        {unit && (
          <span aria-hidden className="shrink-0 text-lg font-extrabold">
            {unit}
          </span>
        )}
      </div>
    </form>
  );
}

function Open({ step, answer, locked, onAnswer }: Props<"open">) {
  const id = useId();
  const sample = useRef<HTMLElement>(null);
  const [ticks, setTicks] = useState<number[]>([]);

  // Panel na dole zasłania część ekranu, więc wzór przewijamy na widok.
  useEffect(() => {
    if (locked) sample.current?.scrollIntoView({ block: "start" });
  }, [locked]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor={id} className="text-sm font-bold text-muted">
          Twoja odpowiedź
        </label>
        <textarea
          id={id}
          value={string(answer)}
          onChange={(e) => onAnswer(e.target.value)}
          readOnly={locked}
          rows={6}
          maxLength={3000}
          className={`w-full resize-y rounded-2xl border-2 border-line bg-surface p-4 text-base leading-relaxed ${FOCUS}`}
        />
        <p className="text-sm text-muted">Nikt tego nie czyta ani nie zapisuje. Za chwilę porównasz tekst ze wzorem.</p>
      </div>
      {locked && (
        <section ref={sample} className="card flex scroll-mt-4 flex-col gap-3 p-5">
          <h2 className="font-extrabold">Przykładowa odpowiedź</h2>
          <p className="whitespace-pre-line leading-relaxed">{step.sample}</p>
          {step.checklist.length > 0 && (
            <fieldset className="flex flex-col gap-1 border-t-2 border-line pt-3">
              <legend className="sr-only">Lista kontrolna</legend>
              <p className="font-bold">Odhacz, co jest w Twojej wersji:</p>
              {step.checklist.map((c, i) => (
                <label key={i} className="flex min-h-11 cursor-pointer items-center gap-3">
                  <input type="checkbox" className="h-5 w-5 shrink-0 accent-[var(--brand)]" checked={ticks.includes(i)} onChange={() => setTicks(toggle(ticks, i))} />
                  {c}
                </label>
              ))}
            </fieldset>
          )}
        </section>
      )}
    </div>
  );
}
