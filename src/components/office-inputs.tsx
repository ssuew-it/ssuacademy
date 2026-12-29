"use client";

import { useId } from "react";
import type { Step } from "@/lib/domain/modules";
import { formatMoney, parseNumber } from "@/lib/domain/numbers";
import { describeEntry, filledRows, postingTotals, toEntries, type PostingRow } from "@/lib/domain/posting";
import { fieldsOf, hits, rowsOf, type Answer } from "@/lib/domain/step-answers";

// Prosty program biurowy w lekcji: dekret w księgach i formularz dokumentu.

type Of<K extends Step["kind"]> = Extract<Step, { kind: K }>;
interface Props<K extends Step["kind"]> {
  step: Of<K>;
  answer: Answer | null;
  locked: boolean;
  onAnswer: (a: Answer | null) => void;
}

const FOCUS = "focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]";
const CELL = `min-h-12 w-full min-w-0 rounded-xl border-2 border-line bg-surface px-3 text-base font-semibold ${FOCUS}`;

function Window({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-label={title} className="overflow-hidden rounded-2xl border-2 border-brand bg-surface">
      <h2 className="bg-brand px-4 py-2.5 text-sm font-bold text-white">{title}</h2>
      {children}
    </section>
  );
}

const START: PostingRow[] = [
  { side: "Wn", account: -1, amount: "" },
  { side: "Ma", account: -1, amount: "" },
];

/** Dlaczego jeszcze nie da się zaksięgować. */
function status(rows: PostingRow[]): string {
  const filled = filledRows(rows);
  if (filled.length === 0) return "Wybierz konta i wpisz kwoty.";
  if (filled.some((r) => r.account < 0)) return "Jedna z pozycji nie ma jeszcze konta.";
  if (filled.some((r) => !((parseNumber(r.amount) ?? 0) > 0))) return "Jedna z pozycji nie ma jeszcze poprawnej kwoty.";
  const { wn, ma, balanced } = postingTotals(rows);
  if (balanced) return "Strony są równe, możesz księgować.";
  return `Strony się różnią o ${formatMoney(Math.abs(wn - ma))} zł. Program nie przyjmie takiego zapisu.`;
}

export function Posting({ step, answer, locked, onAnswer }: Props<"posting">) {
  const rows = rowsOf(answer).length ? rowsOf(answer) : START;
  const totals = postingTotals(rows);
  const entries = toEntries(rows).filter((e) => e.account >= 0 && e.amount > 0);
  const used = [...new Set(entries.map((e) => e.account))].sort((a, b) => step.accounts[a].number.localeCompare(step.accounts[b].number));

  const set = (i: number, patch: Partial<PostingRow>) => onAnswer({ rows: rows.map((r, n) => (n === i ? { ...r, ...patch } : r)) });

  return (
    <div className="flex flex-col gap-4">
      <Window title="Program księgowy: nowy zapis">
        <ol className="flex flex-col divide-y-2 divide-line">
          {rows.map((row, i) => (
            <li key={i}>
              <fieldset disabled={locked} className="flex flex-col gap-2 p-3">
                <legend className="sr-only">Pozycja {i + 1}</legend>
                <div className="flex items-center gap-2">
                  <span aria-hidden className="w-5 shrink-0 text-sm font-bold tabular-nums text-muted">{i + 1}.</span>
                  <select aria-label={`Pozycja ${i + 1}: konto`} value={row.account} onChange={(e) => set(i, { account: Number(e.target.value) })} className={`${CELL} flex-1`}>
                    <option value={-1}>Wybierz konto…</option>
                    {step.accounts.map((a, n) => (
                      <option key={a.number} value={n}>
                        {a.number} {a.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-center gap-2 pl-7">
                  <div className="flex shrink-0 overflow-hidden rounded-xl border-2 border-line">
                    {(["Wn", "Ma"] as const).map((side) => (
                      <button
                        key={side}
                        type="button"
                        aria-pressed={row.side === side}
                        aria-label={`Pozycja ${i + 1}: strona ${side}`}
                        onClick={() => set(i, { side })}
                        className={`min-h-11 min-w-11 cursor-pointer px-3 text-sm font-extrabold ${FOCUS} ${row.side === side ? "bg-brand text-white" : "bg-surface text-muted"}`}
                      >
                        {side}
                      </button>
                    ))}
                  </div>
                  <input
                    aria-label={`Pozycja ${i + 1}: kwota w złotych`}
                    value={row.amount}
                    onChange={(e) => set(i, { amount: e.target.value })}
                    inputMode="decimal"
                    autoComplete="off"
                    placeholder="0,00"
                    maxLength={20}
                    className={`${CELL} text-right tabular-nums`}
                  />
                  {!locked && rows.length > 2 && (
                    <button type="button" aria-label={`Usuń pozycję ${i + 1}`} onClick={() => onAnswer({ rows: rows.filter((_, n) => n !== i) })} className={`grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-xl text-lg text-muted hover:bg-brand-soft ${FOCUS}`}>
                      <span aria-hidden>✕</span>
                    </button>
                  )}
                </div>
              </fieldset>
            </li>
          ))}
        </ol>
        {!locked && rows.length < 6 && (
          <div className="border-t-2 border-line p-3">
            <button type="button" className="btn-quiet w-full text-sm" onClick={() => onAnswer({ rows: [...rows, { side: "Ma", account: -1, amount: "" }] })}>
              + Dodaj pozycję
            </button>
          </div>
        )}
        <div className="border-t-2 border-line bg-brand-soft px-4 py-3 text-sm">
          <dl className="flex justify-between gap-4 font-bold tabular-nums">
            <div className="flex gap-2"><dt>Razem Wn</dt><dd>{formatMoney(totals.wn)}</dd></div>
            <div className="flex gap-2"><dt>Razem Ma</dt><dd>{formatMoney(totals.ma)}</dd></div>
          </dl>
          {!locked && <p role="status" className="mt-1">{status(rows)}</p>}
        </div>
      </Window>

      {used.length > 0 && (
        <section aria-label="Konta po tym zapisie" className="flex flex-col gap-2">
          <h2 className="text-sm font-bold text-muted">Tak wyglądają konta po Twoim zapisie</h2>
          <div className="grid grid-cols-2 gap-3">
            {used.map((n) => (
              <table key={n} className="w-full table-fixed text-sm">
                <caption className="pb-1 text-center font-bold">{step.accounts[n].number} {step.accounts[n].name}</caption>
                <thead>
                  <tr className="border-b-2 border-brand">
                    <th scope="col" className="border-r-2 border-brand px-2 text-left">Wn</th>
                    <th scope="col" className="px-2 text-right">Ma</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="align-top tabular-nums">
                    {(["Wn", "Ma"] as const).map((side) => (
                      <td key={side} className={`h-8 px-2 py-1 ${side === "Wn" ? "border-r-2 border-brand" : "text-right"}`}>
                        {entries.filter((e) => e.account === n && e.side === side).map((e, k) => <span key={k} className="block">{formatMoney(e.amount)}</span>)}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            ))}
          </div>
        </section>
      )}

      {locked && (
        <section className="card flex flex-col gap-2 p-4">
          <h2 className="font-extrabold">Poprawny zapis</h2>
          <ul className="flex flex-col gap-1 text-sm font-semibold tabular-nums">
            {step.correct.map((e, i) => <li key={i}>{describeEntry(e, step.accounts)}</li>)}
          </ul>
        </section>
      )}
    </div>
  );
}

export function OfficeForm({ step, answer, locked, onAnswer }: Props<"form">) {
  const id = useId();
  const values = step.fields.map((_, i) => fieldsOf(answer)[i] ?? "");
  const good = locked ? hits(step, answer) : [];
  const set = (i: number, v: string) => onAnswer({ fields: values.map((old, n) => (n === i ? v : old)) });

  return (
    <Window title="Program: nowy dokument">
      <div className="flex flex-col gap-4 p-4">
        {step.fields.map((f, i) => (
          <div key={i} className="flex flex-col gap-1">
            <label htmlFor={`${id}-${i}`} className="text-sm font-bold">{f.label}</label>
            {f.options.length > 0 ? (
              <select id={`${id}-${i}`} disabled={locked} value={values[i]} onChange={(e) => set(i, e.target.value)} className={CELL}>
                <option value="">Wybierz…</option>
                {f.options.map((o) => <option key={o}>{o}</option>)}
              </select>
            ) : (
              <input
                id={`${id}-${i}`}
                readOnly={locked}
                value={values[i]}
                onChange={(e) => set(i, e.target.value)}
                inputMode={parseNumber(f.expected) !== null ? "decimal" : "text"}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                maxLength={100}
                className={CELL}
              />
            )}
            {locked && <p className={`text-sm font-bold ${good[i] ? "text-success" : ""}`}>{good[i] ? "✓ dobrze" : `✗ powinno być: ${f.expected}`}</p>}
          </div>
        ))}
      </div>
    </Window>
  );
}
