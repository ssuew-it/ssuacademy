"use client";

import { useState, useTransition } from "react";
import { addMemberAction, removeMemberAction, setReviewHelperAction, type SimpleResult } from "@/app/actions";
import type { Committee } from "@/lib/auth/authorize";
import { isTrial, type Track } from "@/lib/domain/tracks";

const TRACKS: { value: Track; label: string; hint: string }[] = [
  { value: "ŚWIEŻĄTKO", label: "Świeżątko", hint: "okres próbny, prostsze zadania" },
  { value: "ŚWIEŻAK", label: "Świeżak", hint: "pierwszy semestr w Komisji" },
  { value: "DZIAŁACZ", label: "Działacz", hint: "działa dłużej" },
];

function ErrorNote({ text }: { text: string }) {
  return (
    <p role="alert" className="rounded-2xl border-2 border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">
      {text}
    </p>
  );
}

export function AddMemberForm({ committee }: { committee: Committee }) {
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [track, setTrack] = useState<Track>("ŚWIEŻAK");
  const [canReview, setCanReview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setAdded(null);
    startTransition(async () => {
      const res = await addMemberAction({ email, fullName, track, canReview: canReview && !isTrial(track), committee });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setAdded(fullName.trim());
      setEmail("");
      setFullName("");
      setCanReview(false);
    });
  }

  return (
    <form onSubmit={save} className="card flex flex-col gap-4 p-4" aria-labelledby="dopisz">
      <h2 id="dopisz" className="text-xl font-extrabold">
        Dopisz osobę
      </h2>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Imię i nazwisko
        <input className="field" value={fullName} onChange={(e) => setFullName(e.target.value)} required minLength={3} maxLength={120} autoComplete="off" />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Adres w domenie Samorządu
        <input
          className="field"
          type="email"
          inputMode="email"
          placeholder="imie.nazwisko@samorzad.ue.wroc.pl"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoComplete="off"
          autoCapitalize="off"
        />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-semibold">Ścieżka</legend>
        {TRACKS.map((t) => (
          <label
            key={t.value}
            className={`flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl border-2 px-4 py-2 text-sm has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)] ${
              track === t.value ? "border-brand bg-brand-soft" : "border-line bg-surface"
            }`}
          >
            <input type="radio" name="track" className="sr-only" checked={track === t.value} onChange={() => setTrack(t.value)} />
            <span className="font-bold">{t.label}</span>
            <span className="text-muted">{t.hint}</span>
          </label>
        ))}
      </fieldset>
      {!isTrial(track) && (
        <label className="flex min-h-11 items-start gap-3 text-sm">
          <input type="checkbox" className="mt-1 h-5 w-5 shrink-0" checked={canReview} onChange={(e) => setCanReview(e.target.checked)} />
          <span>
            <b>Pomaga w ocenianiu.</b> Ocenia prace innych dopiero po oddaniu własnej i nie widzi nazwisk.
          </span>
        </label>
      )}
      {error && <ErrorNote text={error} />}
      {added && (
        <p role="status" className="rounded-2xl bg-success-soft px-4 py-3 text-sm font-semibold">
          {added}: na liście. Możesz dopisać kolejną osobę.
        </p>
      )}
      <button className="btn" disabled={pending}>
        {pending ? "Zapisuję…" : "Dopisz"}
      </button>
    </form>
  );
}

const small = "inline-flex min-h-11 items-center rounded-xl border-2 border-line bg-surface px-4 text-sm font-bold disabled:opacity-60";

export function MemberActions({
  committee,
  email,
  name,
  canReview,
  mayHelp,
}: {
  committee: Committee;
  email: string;
  name: string;
  canReview: boolean;
  /** Główna Komisja tej osoby i nie Świeżątko. */
  mayHelp: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<SimpleResult>) {
    setError(null);
    startTransition(async () => {
      const res = await action();
      if (!res.ok) setError(res.error);
      setConfirming(false);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {confirming ? (
        <div className="flex flex-col gap-2 rounded-2xl bg-brand-soft p-3">
          <p className="text-sm font-semibold">
            Usuwasz z tej Komisji: {name}. Oddane questy i oceny zostaną zapisane, a osobę można dopisać ponownie.
          </p>
          <div className="flex flex-wrap gap-2">
            <button className={`${small} text-red-900`} disabled={pending} onClick={() => run(() => removeMemberAction({ email, committee }))}>
              {pending ? "Usuwam…" : "Tak, usuń"}
            </button>
            <button className={small} disabled={pending} onClick={() => setConfirming(false)}>
              Zostaw
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {mayHelp && (
            <button className={small} disabled={pending} onClick={() => run(() => setReviewHelperAction({ email, committee, on: !canReview }))}>
              {pending ? "Zapisuję…" : canReview ? "Wyłącz pomoc w ocenianiu" : "Włącz pomoc w ocenianiu"}
            </button>
          )}
          <button className={small} disabled={pending} onClick={() => setConfirming(true)} aria-label={`Usuń ${name} z Komisji`}>
            Usuń z Komisji
          </button>
        </div>
      )}
      {error && <ErrorNote text={error} />}
    </div>
  );
}
