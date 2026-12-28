"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { saveDeclarationsAction } from "@/app/actions";
import { CalmError } from "@/components/calm-error";
import { SendingNote } from "@/components/sending-note";
import type { DeclarationItem } from "@/lib/services/development";

const primary = "btn";

const OPTIONS = [
  { value: "BRAK", label: "Brak", hint: "Jeszcze tego nie robiłem/am" },
  { value: "PODSTAWY", label: "Podstawy", hint: "Robiłem/am to kilka razy" },
  { value: "ZAAWANSOWANY", label: "Zaawansowany", hint: "Robię to regularnie, samodzielnie" },
] as const;
type Exp = (typeof OPTIONS)[number]["value"];

export function DeclarationsForm({ items, homeHref }: { items: DeclarationItem[]; homeHref: string }) {
  const [exp, setExp] = useState<Record<string, Exp | undefined>>(
    Object.fromEntries(items.map((i) => [i.competencyId, i.experience ?? undefined])),
  );
  const [grow, setGrow] = useState<Record<string, boolean>>(
    Object.fromEntries(items.map((i) => [i.competencyId, i.wantsToGrow])),
  );
  const [error, setError] = useState<string | null>(null);
  const [earned, setEarned] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();
  const complete = items.every((i) => exp[i.competencyId]);

  function save() {
    setError(null);
    startTransition(async () => {
      const res = await saveDeclarationsAction({
        items: items.map((i) => ({
          competencyId: i.competencyId,
          experience: exp[i.competencyId] as Exp,
          wantsToGrow: !!grow[i.competencyId],
        })),
      });
      if (!res.ok) setError(res.error);
      else setEarned(res.pointsEarned);
    });
  }

  if (earned !== null) {
    return (
      <div className="flex flex-col gap-4 card p-5 text-center">
        <h2 className="text-lg font-bold">Zapisane</h2>
        <p className="text-sm text-muted">
          {earned > 0 ? `+${earned} punktów za deklaracje. ` : ""}Te odpowiedzi trafią do Twojej karty rozwoju
          jako deklaracje, osobno od wyników z questów.
        </p>
        <Link href={homeHref} className={primary}>
          Wróć do questów
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {items.map((i) => (
        <fieldset key={i.competencyId} className="flex flex-col gap-2">
          <legend className="font-semibold">{i.name}</legend>
          <p className="-mt-1 text-xs text-muted">{i.cluster}</p>
          {OPTIONS.map((o) => (
            <label
              key={o.value}
              className={`flex cursor-pointer flex-col rounded-2xl border px-4 py-2.5 text-sm transition ${
                exp[i.competencyId] === o.value ? "border-brand bg-brand text-white" : "border-line bg-surface"
              }`}
            >
              <input
                type="radio"
                name={i.competencyId}
                className="sr-only"
                checked={exp[i.competencyId] === o.value}
                onChange={() => setExp((s) => ({ ...s, [i.competencyId]: o.value }))}
              />
              <span className="font-semibold">{o.label}</span>
              <span className="opacity-80">{o.hint}</span>
            </label>
          ))}
          <label className="flex items-center gap-2 px-1 text-sm">
            <input
              type="checkbox"
              checked={!!grow[i.competencyId]}
              onChange={(e) => setGrow((s) => ({ ...s, [i.competencyId]: e.target.checked }))}
            />
            Chcę się w tym rozwijać
          </label>
        </fieldset>
      ))}
      {error && <CalmError text={error} />}
      {pending && <SendingNote label="Zapisuję Twoje deklaracje…" />}
      <button className={primary} disabled={!complete || pending} onClick={save}>
        {pending ? "Zapisuję…" : "Zapisz deklaracje"}
      </button>
    </div>
  );
}
