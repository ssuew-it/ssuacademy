"use client";

import { BackLink } from "@/components/back-link";
import { MaterialView } from "@/components/material-view";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveRatingsAction } from "@/app/actions";
import type { ReviewSubmission } from "@/lib/services/review";

const primary = "btn";

const LEVEL_NAME: Record<number, string> = { 1: "Początkujący", 2: "Samodzielny", 3: "Mocny" };

export function ReviewForm({ submission }: { submission: ReviewSubmission }) {
  const router = useRouter();
  const [levels, setLevels] = useState<Record<string, number>>({});
  const [comments, setComments] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const complete = submission.criteria.every((c) => levels[c.id]);
  // Tylko adresy http(s): link pochodzi od uczestnika, więc nie renderujemy np. javascript:.
  const safeLink = submission.answer.link && /^https?:\/\//i.test(submission.answer.link) ? submission.answer.link : null;

  function save() {
    setError(null);
    startTransition(async () => {
      const res = await saveRatingsAction({
        submissionId: submission.id,
        ratings: submission.criteria.map((c) => ({
          criterionId: c.id,
          level: levels[c.id],
          comment: comments[c.id] || undefined,
        })),
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(res.next ? `/review/${res.next}` : "/review");
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <BackLink href="/review">Kolejka</BackLink>
        <p className="mt-2 text-sm text-muted">
          {submission.committee} · {submission.quest.id} · zgłoszenie #{submission.code}
        </p>
        <h1 className="text-3xl font-extrabold tracking-tight">{submission.quest.title}</h1>
        {submission.trial && (
          <p className="mt-2 rounded-xl bg-brand-soft px-3 py-2 text-sm">
            <b>Praca Świeżątka.</b> To osoba na okresie próbnym, a zadanie jest prostsze. Oceniaj według rubryki tego zadania.
          </p>
        )}
      </div>

      <details className="card p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Polecenie</summary>
        <div className="mt-2 flex flex-col gap-2 leading-relaxed text-muted">
          {submission.quest.prompt.split("\n\n").map((p, i) => (
            <p key={i}>{p}</p>
          ))}
          {submission.quest.material && <MaterialView material={submission.quest.material} />}
        </div>
      </details>

      {submission.scenario && (
        <section className="card flex flex-col gap-3 p-4 text-sm leading-relaxed">
          <h2 className="font-semibold">Wylosowany wariant: {submission.scenario.project}</h2>
          <p className="whitespace-pre-line break-words text-muted">{submission.scenario.message}</p>
          {submission.scenario.material && <MaterialView material={submission.scenario.material} />}
          {submission.scenario.reviewNote && (
            <p className="whitespace-pre-line break-words rounded-xl bg-accent/20 px-3 py-2">
              <span className="font-semibold">Na co zwrócić uwagę: </span>
              {submission.scenario.reviewNote}
            </p>
          )}
        </section>
      )}

      <section className="flex flex-col gap-3 card p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">Odpowiedź</h2>
        {submission.answer.choice && (
          <p>
            <span className="text-muted">Wybór: </span>
            <strong>{submission.answer.choice}</strong>
          </p>
        )}
        {submission.answer.text && <p className="whitespace-pre-wrap leading-relaxed">{submission.answer.text}</p>}
        {safeLink && (
          <a
            href={safeLink}
            target="_blank"
            rel="noopener noreferrer"
            className="break-all font-semibold underline underline-offset-4"
          >
            Otwórz załączoną pracę
          </a>
        )}
      </section>

      {submission.criteria.length === 0 && (
        <p role="alert" className="rounded-2xl border-2 border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">
          Ten quest nie ma jeszcze rubryki, więc nie da się go ocenić.
        </p>
      )}

      {submission.criteria.map((c) => (
        <fieldset key={c.id} className="flex flex-col gap-2">
          <legend className="mb-1 font-semibold">{c.name}</legend>
          {c.levels.map((l) => (
            <label
              key={l.level}
              className={`flex cursor-pointer items-start gap-3 rounded-2xl border px-4 py-3 transition ${
                levels[c.id] === l.level ? "border-brand bg-brand text-white" : "border-line bg-surface"
              }`}
            >
              <input
                type="radio"
                name={c.id}
                className="sr-only"
                checked={levels[c.id] === l.level}
                onChange={() => setLevels((s) => ({ ...s, [c.id]: l.level }))}
              />
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-black/10 text-sm font-bold">
                {l.level}
              </span>
              <span className="text-sm leading-snug">
                <span className="block font-semibold">{LEVEL_NAME[l.level]}</span>
                {l.description}
              </span>
            </label>
          ))}
          <input
            className="w-full card px-4 py-2.5 text-sm outline-none focus:border-brand"
            placeholder="Komentarz (opcjonalnie)"
            maxLength={1000}
            value={comments[c.id] ?? ""}
            onChange={(e) => setComments((s) => ({ ...s, [c.id]: e.target.value }))}
          />
        </fieldset>
      ))}

      {error && (
        <p role="alert" className="rounded-2xl border-2 border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">
          {error}
        </p>
      )}

      <button className={primary} disabled={!complete || pending} onClick={save}>
        {pending ? "Zapisuję…" : "Zapisz ocenę"}
      </button>
    </div>
  );
}
