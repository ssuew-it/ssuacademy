"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { submitSurveyAction } from "@/app/actions";
import { CalmError } from "@/components/calm-error";
import { SendingNote } from "@/components/sending-note";
import { Mascot } from "@/components/mascot";
import { withCommittee } from "@/lib/content/committees";
import type { TimeFit } from "@/lib/services/pilot";

const RATINGS = [
  { value: 1, label: "Bardzo źle" },
  { value: 2, label: "Raczej źle" },
  { value: 3, label: "Tak sobie" },
  { value: 4, label: "Dobrze" },
  { value: 5, label: "Świetnie" },
];
const TIMES: { value: TimeFit; label: string }[] = [
  { value: "ZA MAŁO", label: "Za mało" },
  { value: "W SAM RAZ", label: "W sam raz" },
  { value: "ZA DUŻO", label: "Za dużo" },
];

export function SurveyForm({ committee }: { committee?: string }) {
  const [rating, setRating] = useState<number | null>(null);
  const [timeFit, setTimeFit] = useState<TimeFit | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [earned, setEarned] = useState<number | null>(null);
  const [pending, startTransition] = useTransition();

  function send() {
    if (rating === null || timeFit === null) return;
    setError(null);
    startTransition(async () => {
      const res = await submitSurveyAction({ rating, timeFit, comment }, committee);
      if (res.ok) setEarned(res.pointsEarned);
      else setError(res.error);
    });
  }

  if (earned !== null) {
    return (
      <div role="status" className="card flex flex-col items-center gap-4 p-5 text-center">
        <Mascot pose="swietuje" size={160} animated />
        <h2 className="text-lg font-bold">Dzięki!</h2>
        <p className="text-sm text-muted">{earned > 0 ? `+${earned} punktów. ` : ""}Twoje uwagi trafią do kolejnej wersji.</p>
        <Link href={withCommittee("/", committee ?? "")} className="btn">
          Wróć na stronę główną
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Choices legend="Jak Ci się robiło questy?" name="rating" options={RATINGS} value={rating} onChange={setRating} />
      <Choices legend="Czasu na zadania było…" name="timeFit" options={TIMES} value={timeFit} onChange={setTimeFit} />
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Co zmienić albo wyjaśnić lepiej? (opcjonalnie)
        <textarea
          className="field min-h-28 resize-y"
          maxLength={2000}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
        />
      </label>
      {error && <CalmError text={error} />}
      {pending && <SendingNote label="Wysyłam Twoje odpowiedzi…" />}
      <button className="btn" disabled={pending || rating === null || timeFit === null} onClick={send}>
        {pending ? "Wysyłam…" : "Wyślij"}
      </button>
    </div>
  );
}

function Choices<T extends string | number>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  legend: string;
  name: string;
  options: { value: T; label: string }[];
  value: T | null;
  onChange: (v: T) => void;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 font-semibold">{legend}</legend>
      {options.map((o) => (
        <label
          key={o.value}
          className={`flex min-h-12 cursor-pointer items-center rounded-2xl border-2 px-4 py-2.5 font-bold has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)] ${
            value === o.value ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface"
          }`}
        >
          <input
            type="radio"
            name={name}
            className="sr-only"
            checked={value === o.value}
            onChange={() => onChange(o.value)}
          />
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}
