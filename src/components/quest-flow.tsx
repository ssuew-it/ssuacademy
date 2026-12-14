"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { submitQuestAction } from "@/app/actions";
import { Guide } from "@/components/guide";
import { Mascot, type Pose } from "@/components/mascot";
import type { QuestView } from "@/lib/services/participant";

const CONFIDENCE = [
  { v: 1, label: "Raczej nie dam rady" },
  { v: 2, label: "Będzie trudno" },
  { v: 3, label: "Pół na pół" },
  { v: 4, label: "Dam radę" },
  { v: 5, label: "Zrobię to z zamkniętymi oczami" },
];

const primary =
  "inline-flex min-h-12 w-full items-center justify-center rounded-full bg-accent px-6 text-base font-bold text-accent-ink shadow-[0_3px_0_0_#c9a010] transition active:translate-y-[2px] active:shadow-none disabled:opacity-50 disabled:shadow-none";
const field =
  "w-full rounded-2xl border border-line bg-surface px-4 py-3 text-base outline-none focus:border-brand focus:ring-2 focus:ring-accent/60";

export function QuestFlow({ quest }: { quest: QuestView }) {
  const [step, setStep] = useState<"confidence" | "answer" | "done">("confidence");
  const [confidence, setConfidence] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [choice, setChoice] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ points: number; pose: Pose; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    if (confidence === null) return;
    setError(null);
    startTransition(async () => {
      const res = await submitQuestAction({
        questId: quest.id,
        confidence,
        text: quest.parts.includes("TEKST") ? text : undefined,
        link: quest.parts.includes("LINK") ? link : undefined,
        choice: quest.parts.includes("WYBÓR") ? choice : undefined,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setResult({ points: res.pointsEarned, pose: res.guide.pose, text: res.guide.text });
      setStep("done");
    });
  }

  if (step === "done" && result) {
    return (
      <div className="flex flex-col items-center gap-5 text-center">
        <Mascot pose="swietuje" size={200} priority />
        <h2 className="text-2xl font-bold">Quest oddany!</h2>
        <p className="rounded-full bg-accent px-4 py-1.5 text-sm font-bold text-accent-ink">
          +{result.points} punktów
        </p>
        <Guide pose={result.pose} text={result.text} size={96} />
        <Link href="/" className={primary}>
          Wróć do listy
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div>
        <p className="text-sm text-muted">
          Quest {quest.order} · ok. {quest.minutes} min
        </p>
        <h1 className="text-2xl font-bold tracking-tight">{quest.title}</h1>
      </div>

      {step === "confidence" ? (
        <>
          <Guide
            pose="mysli"
            text="Zanim zajrzysz do zadania: na ile pewnie czujesz, że zrobisz to dobrze? Szczerość jest tu najlepszą strategią."
          />
          <fieldset className="flex flex-col gap-2.5">
            <legend className="sr-only">Pewność przed zadaniem</legend>
            {CONFIDENCE.map((c) => (
              <label
                key={c.v}
                className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 transition ${
                  confidence === c.v ? "border-brand bg-brand text-white" : "border-line bg-surface"
                }`}
              >
                <input
                  type="radio"
                  name="confidence"
                  className="sr-only"
                  checked={confidence === c.v}
                  onChange={() => setConfidence(c.v)}
                />
                <span className="grid h-7 w-7 place-items-center rounded-full bg-black/10 text-sm font-bold">
                  {c.v}
                </span>
                <span className="font-medium">{c.label}</span>
              </label>
            ))}
          </fieldset>
          <button className={primary} disabled={confidence === null} onClick={() => setStep("answer")}>
            Pokaż zadanie
          </button>
        </>
      ) : (
        <>
          <section className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-5 text-[15px] leading-relaxed">
            {quest.prompt.split("\n\n").map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </section>

          {quest.parts.includes("WYBÓR") && (
            <fieldset className="flex flex-col gap-2.5">
              <legend className="mb-1 text-sm font-semibold">Twój wybór</legend>
              {quest.options.map((o) => (
                <label
                  key={o}
                  className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 ${
                    choice === o ? "border-brand bg-brand text-white" : "border-line bg-surface"
                  }`}
                >
                  <input
                    type="radio"
                    name="choice"
                    className="sr-only"
                    checked={choice === o}
                    onChange={() => setChoice(o)}
                  />
                  {o}
                </label>
              ))}
            </fieldset>
          )}

          {quest.parts.includes("LINK") && (
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Link (Canva, Dysk Google)
              <input
                className={field}
                type="url"
                inputMode="url"
                placeholder="https://"
                value={link}
                onChange={(e) => setLink(e.target.value)}
              />
              <span className="text-xs font-normal text-muted">
                Upewnij się, że link jest udostępniony dla osób z linkiem.
              </span>
            </label>
          )}

          {quest.parts.includes("TEKST") && (
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Twoja odpowiedź
              <textarea
                className={`${field} min-h-40 resize-y`}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
            </label>
          )}

          {error && (
            <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800">
              {error}
            </p>
          )}

          <button className={primary} disabled={pending} onClick={submit}>
            {pending ? "Wysyłam…" : "Oddaj quest"}
          </button>
        </>
      )}

      <Link href="/" className="text-center text-sm text-muted underline underline-offset-4">
        Wróć do listy
      </Link>
    </div>
  );
}
