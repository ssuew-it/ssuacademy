"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { submitQuestAction } from "@/app/actions";
import { CalmError } from "@/components/calm-error";
import { CheckPanel } from "@/components/check-panel";
import { Guide } from "@/components/guide";
import { LinkedText } from "@/components/linked-text";
import { MaterialView } from "@/components/material-view";
import { Mascot, type Pose } from "@/components/mascot";
import { QuestRain } from "@/components/quest-rain";
import { QuestRecap } from "@/components/quest-recap";
import { SendingNote } from "@/components/sending-note";
import { useAttention } from "@/components/use-attention";
import { useStepFocus } from "@/components/use-step-focus";
import { withCommittee } from "@/lib/content/committees";
import { celebrationPose } from "@/lib/content/quest-rain";
import { writingMood } from "@/lib/content/writing-mood";
import { browserStorage, clearDraft, loadDraft, saveDraft } from "@/lib/draft";
import { addPendingPoints } from "@/lib/points-flight";
import type { QuestView } from "@/lib/services/participant";

const CONFIDENCE = [
  { v: 1, label: "Raczej nie dam rady" },
  { v: 2, label: "Będzie trudno" },
  { v: 3, label: "Pół na pół" },
  { v: 4, label: "Dam radę" },
  { v: 5, label: "Zrobię to z zamkniętymi oczami" },
];

const primary = "btn";
const field = "field";

const noSubscription = () => () => {};

// Szkic leży w przeglądarce, więc serwer go nie zna. Po hydratacji montujemy formularz
// od nowa (key), już z odczytanym szkicem.
export function QuestFlow({ quest, storageKey }: { quest: QuestView; storageKey: string }) {
  const inBrowser = useSyncExternalStore(noSubscription, () => true, () => false);
  return <QuestForm key={inBrowser ? "browser" : "server"} quest={quest} storageKey={storageKey} inBrowser={inBrowser} />;
}

function QuestForm({ quest, storageKey, inBrowser }: { quest: QuestView; storageKey: string; inBrowser: boolean }) {
  const [store] = useState(() => (inBrowser ? browserStorage() : null));
  const [draft] = useState(() => (store ? loadDraft(store, storageKey) : null));
  const [step, setStep] = useState<"confidence" | "answer" | "done">(draft?.started ? "answer" : "confidence");
  const [confidence, setConfidence] = useState<number | null>(draft?.confidence ?? null);
  const [text, setText] = useState(draft?.text ?? "");
  const [link, setLink] = useState(draft?.link ?? "");
  const [choice, setChoice] = useState(draft && quest.options.includes(draft.choice) ? draft.choice : "");
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    points: number;
    pose: Pose;
    text: string;
    streakDays: number;
    submitted: number;
    total: number;
  } | null>(null);
  const home = withCommittee("/", quest.committee);
  const heading = useStepFocus<HTMLHeadingElement>(step);
  const [pending, startTransition] = useTransition();
  const mood = writingMood({
    needsText: quest.parts.includes("TEKST"),
    needsLink: quest.parts.includes("LINK"),
    needsChoice: quest.parts.includes("WYBÓR"),
    text,
    link,
    choice,
  });

  const attention = useAttention(step === "answer" && !pending, !!(text.trim() || link.trim() || choice));

  useEffect(() => {
    if (step === "done" || confidence === null) return;
    saveDraft(store, storageKey, { confidence, started: step === "answer", text, link, choice });
  }, [store, storageKey, step, confidence, text, link, choice]);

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
      clearDraft(store, storageKey);
      addPendingPoints(res.pointsEarned);
      setResult({
        points: res.pointsEarned,
        pose: res.guide.pose,
        text: res.guide.text,
        streakDays: res.streakDays,
        submitted: res.submitted,
        total: res.total,
      });
      setStep("done");
    });
  }

  if (step === "done" && result) {
    return (
      <>
        <div className="pop-in relative flex flex-col items-center gap-5 overflow-hidden pb-80 text-center">
          <Mascot pose={celebrationPose(quest.committee)} size={240} fit priority animated />
          <h2 ref={heading} tabIndex={-1} style={{ outline: "none" }} className="text-3xl font-extrabold">Quest oddany!</h2>
          <QuestRecap submitted={result.submitted} total={result.total} streakDays={result.streakDays} />
        </div>
        {/* Poza .pop-in: transformowany rodzic zmieniłby układ position: fixed. */}
        <QuestRain committee={quest.committee} />
        <CheckPanel
          points={result.points}
          awaitingReview={quest.gradingMode.toUpperCase() === "RUBRYKA"}
          guide={{ pose: result.pose, text: result.text }}
          href={home}
        />
      </>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Link href={home} aria-label="Wróć do listy questów" className="btn-close">
            <span aria-hidden>✕</span>
          </Link>
          <div
            role="progressbar"
            aria-label="Krok questa"
            aria-valuemin={1}
            aria-valuemax={2}
            aria-valuenow={step === "confidence" ? 1 : 2}
            className="flex h-3.5 flex-1 gap-1.5"
          >
            <span className="flex-1 rounded-full bg-accent" />
            <span className={`flex-1 rounded-full transition-colors ${step === "confidence" ? "bg-line" : "bg-accent"}`} />
          </div>
        </div>
        <div>
          <p className="text-sm font-semibold text-muted">
            Quest {quest.order} · ok. {quest.minutes} min
          </p>
          <h1 ref={heading} tabIndex={-1} style={{ outline: "none" }} className="text-3xl font-extrabold tracking-tight">{quest.title}</h1>
        </div>
      </div>

      {step === "confidence" ? (
        <>
          <Guide
            animated
            hopKey={confidence ?? 0}
            pose="mysli"
            text="Zanim zajrzysz do zadania: jak myślisz, dobrze Ci pójdzie? Zaznacz szczerze, na karcie porównamy to z wynikiem."
          />
          <fieldset className="flex flex-col gap-2.5">
            <legend className="sr-only">Pewność przed zadaniem</legend>
            {CONFIDENCE.map((c) => (
              <label
                key={c.v}
                className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 font-bold transition has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)] ${
                  confidence === c.v
                    ? "border-brand bg-brand-soft text-brand shadow-[0_3px_0_0_var(--brand)]"
                    : "border-line bg-surface shadow-[0_3px_0_0_var(--line)] hover:border-brand/40"
                }`}
              >
                <input
                  type="radio"
                  name={`confidence-${quest.id}`}
                  className="sr-only"
                  checked={confidence === c.v}
                  onChange={() => setConfidence(c.v)}
                />
                <span className={`grid h-8 w-8 place-items-center rounded-full text-sm font-extrabold ${confidence === c.v ? "bg-brand text-white" : "bg-line text-muted"}`}>
                  {c.v}
                </span>
                <span className="font-medium">{c.label}</span>
              </label>
            ))}
          </fieldset>
          <button className={primary} disabled={confidence === null} onClick={() => setStep("answer")}>
            Pokaż zadanie
          </button>
          {quest.scenario && (
            <p className="text-center text-sm text-muted">
              Na następnym ekranie znajdziesz polecenie i wiadomość, z którą będziesz pracować.
            </p>
          )}
        </>
      ) : (
        <>
          <section className="card flex max-w-prose flex-col gap-3 p-5 text-base leading-relaxed">
            {quest.prompt.split("\n\n").map((p, i) => (
              <p key={i} className="break-words">
                <LinkedText text={p} />
              </p>
            ))}
            {quest.material && <MaterialView material={quest.material} />}
          </section>

          {quest.scenario && (
            <section aria-labelledby="material" className="flex max-w-prose flex-col gap-2">
              <h2 id="material" className="text-xl font-extrabold">
                Materiał do zadania
              </h2>
              <p className="whitespace-pre-line break-words rounded-2xl rounded-tl-sm border-2 border-brand/25 bg-brand-soft p-5 leading-relaxed">
                <LinkedText text={quest.scenario} />
              </p>
              {quest.scenarioMaterial && <MaterialView material={quest.scenarioMaterial} />}
              <p className="text-xs text-muted">Szczegóły zmyśliliśmy na potrzeby zadania.</p>
            </section>
          )}

          {quest.parts.includes("WYBÓR") && (
            <fieldset className="flex flex-col gap-2.5">
              <legend className="mb-1 text-sm font-semibold">Twój wybór</legend>
              {quest.options.map((o) => (
                <label
                  key={o}
                  className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 font-bold has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)] ${
                    choice === o
                      ? "border-brand bg-brand-soft text-brand shadow-[0_3px_0_0_var(--brand)]"
                      : "border-line bg-surface shadow-[0_3px_0_0_var(--line)]"
                  }`}
                >
                  <input
                    type="radio"
                    name={`choice-${quest.id}`}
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

          {pending ? (
            <SendingNote label="Wysyłam Twoją odpowiedź…" />
          ) : (
            <Guide animated size={attention ? 110 : 88} pose={(attention ?? mood).pose} text={(attention ?? mood).text} />
          )}

          {store && (
            <p className="text-xs text-muted">
              {draft?.started ? "Wczytaliśmy Twój szkic. " : ""}Szkic zapisuje się na tym urządzeniu, możesz wrócić później.
            </p>
          )}

          {error && <CalmError text={error} />}

          <button className={primary} disabled={pending} onClick={submit}>
            {pending ? "Wysyłam…" : "Oddaj quest"}
          </button>
        </>
      )}

    </div>
  );
}
