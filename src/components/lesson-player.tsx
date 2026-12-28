"use client";

import Link from "next/link";
import { useId, useLayoutEffect, useRef, useState, useTransition } from "react";
import { completeLessonAction, type CompleteLessonActionResult } from "@/app/actions";
import { CheckPanel } from "@/components/check-panel";
import { CodeExercise } from "@/components/code-exercise";
import { Guide } from "@/components/guide";
import { SendingNote } from "@/components/sending-note";
import { CalmError } from "@/components/calm-error";
import { Mascot } from "@/components/mascot";
import { Heart } from "@/components/progress";
import { introFor, reactionFor, type Reaction } from "@/lib/domain/lesson-reactions";
import type { Lesson, Step } from "@/lib/domain/modules";
import { addPendingPoints } from "@/lib/points-flight";

type Done = Extract<CompleteLessonActionResult, { ok: true }>;

const optionBase =
  "flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left font-bold has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]";

interface Feedback {
  good: boolean | null; // null: scenariusz bez klucza
  text: string;
  explanation: string;
  reaction: Reaction;
}

/** Jeden krok na ekranie: treść, odpowiedź, informacja zwrotna, dalej. */
export function LessonPlayer({
  lesson,
  moduleId,
  repeat,
  preview,
}: {
  lesson: Lesson;
  moduleId: string;
  repeat: boolean;
  preview: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [mistakes, setMistakes] = useState(0);
  /** Dobre odpowiedzi z rzędu (scenariusz bez klucza nie przerywa serii). */
  const [run, setRun] = useState(0);
  const [done, setDone] = useState<Done | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const nextRef = useRef<HTMLButtonElement>(null);
  const finished = useRef(false);

  // Next chowa stronę zamiast ją odmontować. Po ukończeniu lekcji czyścimy stan przy wyjściu,
  // żeby powrót zaczynał powtórkę, a nie pokazywał stary ekran wyniku.
  // Niedokończona lekcja zostaje tam, gdzie była.
  useLayoutEffect(() => {
    return () => {
      if (!finished.current) return;
      finished.current = false;
      setIndex(0);
      setPicked(null);
      setFeedback(null);
      setMistakes(0);
      setRun(0);
      setDone(null);
    };
  }, []);

  const step = lesson.steps[index];
  const total = lesson.steps.length;
  const backHref = preview ? "/content#moduly" : `/learn/${encodeURIComponent(moduleId)}`;

  function check() {
    if (picked === null) return;
    settle(evaluate(step, picked));
  }

  function settle(fb: Omit<Feedback, "reaction">) {
    const nextRun = fb.good === true ? run + 1 : fb.good === false ? 0 : run;
    if (fb.good === false) setMistakes((m) => m + 1);
    setRun(nextRun);
    setFeedback({ ...fb, reaction: reactionFor({ good: fb.good, run: nextRun, n: index }) });
    // Fokus na "Dalej", żeby czytnik ekranu i klawiatura nie gubiły miejsca.
    requestAnimationFrame(() => nextRef.current?.focus());
  }

  function advance() {
    setFeedback(null);
    setPicked(null);
    if (index + 1 < total) {
      setIndex(index + 1);
      return;
    }
    if (preview) {
      finished.current = true;
      setDone({ ok: true, pointsEarned: 0, repeat: true, moduleDone: false, nextLessonId: null, moduleId, guide: { pose: "swietuje", text: "Podgląd zakończony. Nic nie zapisano." }, hearts: { hearts: 0, max: 0, nextAt: null }, rest: null });
      return;
    }
    setError(null);
    startTransition(async () => {
      const res = await completeLessonAction({ lessonId: lesson.id, mistakes });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      addPendingPoints(res.pointsEarned);
      finished.current = true;
      setDone(res);
    });
  }

  if (done) {
    const href = done.nextLessonId && !preview ? `/lesson/${encodeURIComponent(done.nextLessonId)}` : backHref;
    return (
      <>
        <div className="pop-in flex flex-col items-center gap-5 pb-80 text-center">
          <Mascot pose={done.guide.pose} size={200} priority animated />
          <h2 className="text-3xl font-extrabold">{done.moduleDone ? "Moduł ukończony!" : "Lekcja zaliczona!"}</h2>
          <p className="text-muted">{lesson.title}</p>
          {!preview && done.hearts.max > 0 && !done.repeat && (
            <p className="flex items-center gap-1.5 font-bold text-red-600">
              <Heart className="h-5 w-5" />
              <span className="text-foreground">Serduszka: {done.hearts.hearts} z {done.hearts.max}</span>
            </p>
          )}
          {!preview && done.rest && <p className="max-w-xs text-sm font-semibold text-muted">{done.rest}</p>}
        </div>
        {/* Poza .pop-in: transformowany rodzic zmieniłby układ position: fixed. */}
        <CheckPanel points={done.pointsEarned} awaitingReview={false} guide={done.guide} href={href} />
      </>
    );
  }

  return (
    <div className="flex flex-1 flex-col gap-5 pb-72">
      <div className="flex items-center gap-3">
        <Link href={backHref} aria-label="Wyjdź z lekcji" className="grid h-10 w-10 place-items-center rounded-full text-xl text-muted hover:bg-brand-soft">
          <span aria-hidden>✕</span>
        </Link>
        <div
          role="progressbar"
          aria-label="Postęp w lekcji"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={index}
          className="h-3.5 flex-1 overflow-hidden rounded-full bg-line"
        >
          <div
            className="h-full rounded-full bg-accent transition-[width] duration-500 motion-reduce:transition-none"
            style={{ width: `${(index / total) * 100}%` }}
          />
        </div>
      </div>

      {(preview || repeat) && (
        <p className="rounded-xl bg-brand-soft px-3 py-2 text-sm font-semibold text-brand">
          {preview ? "Podgląd: nic nie zostanie zapisane." : "Powtórka: punkty były już za pierwszy raz."}
        </p>
      )}

      <div key={index} className="pop-in flex flex-col gap-4">
        <Guide {...introFor({ kind: step.kind, index, total })} size={72} animated hopKey={index} />
        {step.title && <h1 className="text-2xl font-extrabold tracking-tight">{step.title}</h1>}
        <section className="card flex flex-col gap-3 p-5 text-base leading-relaxed">
          {step.body.split("\n\n").map((p, i) =>
            p.startsWith("```") ? (
              <pre key={i} className="overflow-x-auto rounded-xl bg-brand-soft p-3 text-sm"><code>{p.replace(/^```\n?|\n?```$/g, "")}</code></pre>
            ) : (
              <p key={i}>{p}</p>
            ),
          )}
        </section>
        <Answers step={step} picked={picked} locked={feedback !== null} onPick={setPicked} />
      </div>

      {/* Poza .pop-in, bo ma własny pasek na dole (position: fixed). */}
      {step.kind === "code" && (
        <CodeExercise
          key={`kod-${index}`}
          step={step}
          locked={feedback !== null}
          onFinish={(solved) =>
            settle({
              good: solved,
              text: solved ? "Wszystkie testy przechodzą!" : "Porównaj rozwiązanie ze swoim kodem.",
              explanation: step.explanation,
            })
          }
        />
      )}

      {error && <CalmError text={error} />}

      {feedback ? (
        <FeedbackPanel fb={feedback} pending={pending} onNext={advance} nextRef={nextRef} last={index + 1 === total} />
      ) : step.kind === "code" ? null : (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-line bg-surface pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-md px-4 pt-4">
            {pending && <SendingNote label="Zapisuję ukończoną lekcję…" />}
            {step.kind === "card" ? (
              <button className="btn" onClick={advance} disabled={pending}>
                {index + 1 === total ? "Zakończ" : "Dalej"}
              </button>
            ) : (
              <button className="btn" onClick={check} disabled={picked === null}>
                Sprawdź
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function evaluate(step: Step, picked: number): Omit<Feedback, "reaction"> {
  if (step.kind === "choice") {
    const good = picked === step.correct;
    return {
      good,
      text: good ? "Dokładnie tak!" : `Prawie. Poprawna odpowiedź: ${step.options[step.correct]}`,
      explanation: step.explanation,
    };
  }
  if (step.kind === "truefalse") {
    const good = (picked === 0) === step.correct;
    return {
      good,
      text: good ? "Dokładnie tak!" : `Prawie. Poprawna odpowiedź: ${step.correct ? "Prawda" : "Fałsz"}`,
      explanation: step.explanation,
    };
  }
  if (step.kind === "scenario") {
    const opt = step.options[picked];
    const good = step.correct === null ? null : picked === step.correct;
    const best = step.correct !== null && picked !== step.correct ? ` Najlepsza opcja: ${step.options[step.correct].text}` : "";
    return { good, text: `${opt.feedback}${best}`, explanation: step.explanation };
  }
  return { good: null, text: "", explanation: "" };
}

function Answers({
  step,
  picked,
  locked,
  onPick,
}: {
  step: Step;
  picked: number | null;
  locked: boolean;
  onPick: (i: number) => void;
}) {
  const group = useId();
  let labels: string[];
  if (step.kind === "choice") labels = step.options;
  else if (step.kind === "truefalse") labels = ["Prawda", "Fałsz"];
  else if (step.kind === "scenario") labels = step.options.map((o) => o.text);
  else return null;

  return (
    <fieldset className="flex flex-col gap-2.5" disabled={locked}>
      <legend className="sr-only">Wybierz odpowiedź</legend>
      {labels.map((label, i) => (
        <label
          key={i}
          className={`${optionBase} ${
            picked === i
              ? "border-brand bg-brand-soft text-brand shadow-[0_3px_0_0_var(--brand)]"
              : "border-line bg-surface shadow-[0_3px_0_0_var(--line)]"
          }`}
        >
          <input type="radio" name={group} className="sr-only" checked={picked === i} onChange={() => onPick(i)} />
          {label}
        </label>
      ))}
    </fieldset>
  );
}

function FeedbackPanel({
  fb,
  pending,
  onNext,
  nextRef,
  last,
}: {
  fb: Feedback;
  pending: boolean;
  onNext: () => void;
  nextRef: React.RefObject<HTMLButtonElement | null>;
  last: boolean;
}) {
  const tone = fb.good === true ? "border-success bg-success-soft" : fb.good === false ? "border-accent-deep bg-[#fff6d6]" : "border-line bg-brand-soft";
  return (
    <div className={`slide-up fixed inset-x-0 bottom-0 z-40 border-t-2 pb-[max(1rem,env(safe-area-inset-bottom))] ${tone}`}>
      <div className="mx-auto flex max-w-md flex-col gap-3 px-4 pt-4">
        {pending ? (
          <SendingNote label="Zapisuję ukończoną lekcję…" />
        ) : (
          <div className="flex items-center gap-3">
            <Mascot pose={fb.reaction.pose} size={64} priority animated />
            <p className="text-sm font-bold leading-snug">{fb.reaction.text}</p>
          </div>
        )}
        <div role="status" className="flex flex-col gap-1">
          <p className="text-lg font-extrabold">{fb.text}</p>
          {fb.explanation && <p className="text-sm font-semibold text-muted">{fb.explanation}</p>}
        </div>
        <button ref={nextRef} className="btn" onClick={onNext} disabled={pending}>
          {pending ? "Zapisuję…" : last ? "Zakończ" : "Dalej"}
        </button>
      </div>
    </div>
  );
}
