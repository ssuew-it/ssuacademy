"use client";

import Link from "next/link";
import { useId, useLayoutEffect, useRef, useState, useTransition } from "react";
import { completeLessonAction, type CompleteLessonActionResult } from "@/app/actions";
import { CheckPanel } from "@/components/check-panel";
import { CodeExercise } from "@/components/code-exercise";
import { Guide } from "@/components/guide";
import { StepInput } from "@/components/step-inputs";
import { useStepFocus } from "@/components/use-step-focus";
import { SendingNote } from "@/components/sending-note";
import { CalmError } from "@/components/calm-error";
import { Mascot } from "@/components/mascot";
import { MaterialView } from "@/components/material-view";
import { Heart } from "@/components/progress";
import { introFor, reactionFor, type Reaction } from "@/lib/domain/lesson-reactions";
import type { Lesson, Step } from "@/lib/domain/modules";
import { PageExercise, ScriptExercise } from "@/components/workshop";
import { evaluate, isComplete, type Answer, type Evaluation } from "@/lib/domain/step-answers";
import { addPendingPoints } from "@/lib/points-flight";

type Done = Extract<CompleteLessonActionResult, { ok: true }>;

const optionBase =
  "flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left font-bold has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus)]";

const CHECK_LABEL: Partial<Record<Step["kind"], string>> = { open: "Porównaj ze wzorem", posting: "Zaksięguj", form: "Zapisz dokument" };

interface Feedback extends Evaluation {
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
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [mistakes, setMistakes] = useState(0);
  /** Dobre odpowiedzi z rzędu (scenariusz bez klucza nie przerywa serii). */
  const [run, setRun] = useState(0);
  const [done, setDone] = useState<Done | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const screen = useStepFocus<HTMLDivElement>(done ? "wynik" : index);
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
      setAnswer(null);
      setFeedback(null);
      setMistakes(0);
      setRun(0);
      setDone(null);
    };
  }, []);

  const step = lesson.steps[index];
  const total = lesson.steps.length;
  const locked = feedback !== null;
  /** Kroki z własnym przyciskiem na dole zamiast wspólnego „Sprawdź”. */
  const ownBar = step.kind === "code" || step.kind === "script" || step.kind === "page";
  const backHref = preview ? "/content#moduly" : `/learn/${encodeURIComponent(moduleId)}`;

  function check() {
    if (answer === null || feedback || !isComplete(step, answer)) return;
    settle(evaluate(step, answer));
  }

  function settle(fb: Evaluation) {
    const nextRun = fb.good === true ? run + 1 : fb.good === false ? 0 : run;
    if (fb.good === false) setMistakes((m) => m + 1);
    setRun(nextRun);
    setFeedback({ ...fb, reaction: reactionFor({ good: fb.good, run: nextRun, n: index, own: step.kind === "open" }) });
    // Fokus na "Dalej", żeby czytnik ekranu i klawiatura nie gubiły miejsca.
    requestAnimationFrame(() => nextRef.current?.focus());
  }

  function advance() {
    setFeedback(null);
    setAnswer(null);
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
        <div ref={screen} tabIndex={-1} style={{ outline: "none" }} className="pop-in flex flex-col items-center gap-5 pb-80 text-center">
          <Mascot pose={done.guide.pose} size={200} fit priority animated />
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
        <Link href={backHref} aria-label="Wyjdź z lekcji" className="btn-close">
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
          {preview ? "To tylko podgląd, nic się nie zapisze." : "To powtórka, punkty masz już z pierwszego razu."}
        </p>
      )}

      <div key={index} ref={screen} tabIndex={-1} style={{ outline: "none" }} className="pop-in flex flex-col gap-4">
        <Guide {...introFor({ kind: step.kind, index, total })} size={72} animated hopKey={index} />
        {step.title && <h1 className="text-2xl font-extrabold tracking-tight">{step.title}</h1>}
        {step.kind !== "gaps" && (
          <section className="card flex flex-col gap-3 p-5 text-base leading-relaxed">
            {step.body.split("\n\n").map((p, i) =>
              p.startsWith("```") ? (
                <pre key={i} className="overflow-x-auto rounded-xl bg-brand-soft p-3 text-sm"><code>{p.replace(/^```\n?|\n?```$/g, "")}</code></pre>
              ) : p.startsWith("- ") ? (
                <ul key={i} className="flex list-disc flex-col gap-1 pl-5">
                  {p.split("\n").map((item) => <li key={item}>{item.replace(/^- /, "")}</li>)}
                </ul>
              ) : (
                <p key={i}>{p}</p>
              ),
            )}
          </section>
        )}
        {step.material && <MaterialView material={step.material} />}
        <Answers step={step} picked={typeof answer === "number" ? answer : null} locked={locked} onPick={setAnswer} />
        <StepInput step={step} answer={answer} locked={locked} onAnswer={setAnswer} onSubmit={check} />
      </div>

      {/* Poza .pop-in, bo ma własny pasek na dole (position: fixed). */}
      {step.kind === "code" && (
        <CodeExercise
          key={`kod-${index}`}
          step={step}
          locked={locked}
          onFinish={(solved) =>
            settle({
              good: solved,
              text: solved ? "Wszystkie testy przechodzą!" : "Porównaj rozwiązanie ze swoim kodem.",
              explanation: step.explanation,
            })
          }
        />
      )}

      {step.kind === "script" && (
        <ScriptExercise
          key={`skrypt-${index}`}
          step={step}
          locked={locked}
          onFinish={(solved) => settle({ good: solved, text: solved ? "Działa! Skrypt robi to, co trzeba." : "Porównaj rozwiązanie ze swoim skryptem.", explanation: step.explanation })}
        />
      )}
      {step.kind === "page" && (
        <PageExercise
          key={`strona-${index}`}
          step={step}
          locked={locked}
          onFinish={(solved) => settle({ good: solved, text: solved ? "Strona ma wszystko, co trzeba!" : "Porównaj rozwiązanie ze swoim kodem.", explanation: step.explanation })}
        />
      )}

      {error && <CalmError text={error} />}

      {feedback ? (
        <FeedbackPanel fb={feedback} pending={pending} onNext={advance} nextRef={nextRef} last={index + 1 === total} />
      ) : ownBar ? null : (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-line bg-surface pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="mx-auto max-w-md px-4 pt-4">
            {pending && <SendingNote label="Zapisuję ukończoną lekcję…" />}
            {step.kind === "card" ? (
              <button className="btn" onClick={advance} disabled={pending}>
                {index + 1 === total ? "Zakończ" : "Dalej"}
              </button>
            ) : (
              <button className="btn" onClick={check} disabled={!isComplete(step, answer)}>
                {CHECK_LABEL[step.kind] ?? "Sprawdź"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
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
