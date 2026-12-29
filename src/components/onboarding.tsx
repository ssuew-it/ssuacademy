"use client";

import { useEffect, useRef, useState } from "react";
import { acceptConsentAction } from "@/app/actions";
import { AccountMenu } from "@/components/account-menu";
import { Guide } from "@/components/guide";
import { Mascot } from "@/components/mascot";
import { Flame, Snowflake, Star } from "@/components/progress";
import { Sky } from "@/components/sky";
import { CLAUSE_POINTS } from "@/lib/content/clause";
import { EVENT_POINTS } from "@/lib/domain/gamification";
import { FREEZE_EVERY } from "@/lib/domain/streak";

const STEPS = 4;
const LAST = STEPS - 1;

const QUEST_STEPS = [
  { title: "Mówisz, jak pewnie się czujesz", text: "Jedno kliknięcie, zanim zobaczysz zadanie." },
  { title: "Robisz krótkie zadanie", text: "Takie, jakie zdarza się w Twojej Komisji." },
  { title: "Dostajesz ocenę", text: "Trafia na Twoją kartę rozwoju. Z niej dowiesz się, co Ci już wychodzi, a co warto poćwiczyć." },
];

const REWARDS = [
  {
    icon: <Star className="h-7 w-7 text-accent-deep" />,
    title: "Punkty",
    text: `Za każdy zrobiony krok, niezależnie od oceny. Za quest dostajesz ${EVENT_POINTS.CONFIDENCE + EVENT_POINTS.SUBMIT}.`,
  },
  {
    icon: <Flame className="h-7 w-7 text-streak" />,
    title: "Seria",
    text: "Zrób coś małego każdego dnia, a będzie rosła.",
  },
  {
    icon: <Snowflake className="h-7 w-7 text-brand" />,
    title: "Zamrożenie",
    text: `Dostajesz je co ${FREEZE_EVERY} dni serii. Ratuje serię, gdy opuścisz jeden dzień.`,
  },
];

/** Pierwsze wejście: trzy ekrany wprowadzenia i klauzula. Po zmianie klauzuli wracający widzą tylko ją. */
export function Onboarding({ firstName, welcome, returning }: { firstName: string; welcome: string; returning: boolean }) {
  const [step, setStep] = useState(returning ? LAST : 0);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // Czytnik ekranu ma przeczytać nowy ekran, a długi poprzedni nie może zostawić przewiniętej strony.
  useEffect(() => {
    if (!moved.current) return;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  function go(to: number) {
    moved.current = true;
    setStep(to);
  }

  // Nagłówek dostaje fokus z kodu i nie da się go kliknąć, więc nie pokazujemy ramki.
  const h1 = "text-3xl font-extrabold tracking-tight";

  return (
    <>
      <Sky />
      <div className="flex items-center gap-3">
        <AccountMenu />
        {!returning && (
          <div
            role="progressbar"
            aria-label="Krok wprowadzenia"
            aria-valuemin={1}
            aria-valuemax={STEPS}
            aria-valuenow={step + 1}
            className="flex h-3.5 flex-1 gap-1.5"
          >
            {Array.from({ length: STEPS }, (_, i) => (
              <span key={i} className={`flex-1 rounded-full transition-colors motion-reduce:transition-none ${i <= step ? "bg-accent" : "bg-surface"}`} />
            ))}
          </div>
        )}
      </div>

      <section key={step} className="flex flex-col gap-5">
        {step === 0 && (
          <div className="flex flex-col items-center gap-4 text-center">
            <Mascot pose="wita" size={220} priority animated />
            <h1 ref={heading} tabIndex={-1} style={{ outline: "none" }} className={h1}>
              Miło Cię widzieć, {firstName}!
            </h1>
            <p className="card p-4 font-semibold leading-snug">{welcome}</p>
          </div>
        )}

        {step === 1 && (
          <>
            <h1 ref={heading} tabIndex={-1} style={{ outline: "none" }} className={h1}>
              Jak wygląda quest
            </h1>
            <Guide pose="mysli" text="Najwygodniej zrobić wszystkie questy za jednym razem. Jak ktoś Ci przerwie, szkic poczeka na tym urządzeniu." animated />
            <ol className="flex flex-col gap-3">
              {QUEST_STEPS.map((s, i) => (
                <Item key={s.title} index={i} title={s.title} text={s.text}>
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-accent text-lg font-extrabold text-accent-ink">{i + 1}</span>
                </Item>
              ))}
            </ol>
          </>
        )}

        {step === 2 && (
          <>
            <h1 ref={heading} tabIndex={-1} style={{ outline: "none" }} className={h1}>
              Co zbierasz po drodze
            </h1>
            <Guide pose="olsnienie" text="Rankingu nie szukaj, bo go nie ma. Zbierasz dla siebie." animated />
            <ul className="flex flex-col gap-3">
              {REWARDS.map((r, i) => (
                <Item key={r.title} index={i} title={r.title} text={r.text}>
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-soft">{r.icon}</span>
                </Item>
              ))}
            </ul>
          </>
        )}

        {step === LAST && (
          <>
            <h1 ref={heading} tabIndex={-1} style={{ outline: "none" }} className={h1}>
              {returning ? "Zmieniły się informacje o danych" : "Zanim zaczniemy"}
            </h1>
            <Guide
              pose="wspiera"
              text={returning ? "Przeczytaj je, zanim wrócisz do questów. Twój postęp jest bezpieczny." : "Ostatnia rzecz: co się dzieje z Twoimi danymi."}
              animated
            />
            <ul className="card flex flex-col gap-2.5 p-5 text-sm leading-snug">
              {CLAUSE_POINTS.map((p) => (
                <li key={p} className="flex gap-2.5">
                  <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                  <span className="min-w-0 break-words">{p}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {step === LAST ? (
        <form action={acceptConsentAction}>
          <button className="btn">{returning ? "Rozumiem, wracam do questów" : "Rozumiem, zaczynam"}</button>
        </form>
      ) : (
        <button type="button" className="btn" onClick={() => go(step + 1)}>
          {step === 0 ? "Pokaż, jak to działa" : "Dalej"}
        </button>
      )}

      {!returning && (
        <div className="flex justify-between text-sm font-bold">
          {step > 0 ? (
            <button type="button" className="min-h-11 px-2 underline underline-offset-4" onClick={() => go(step - 1)}>
              Wstecz
            </button>
          ) : (
            <span />
          )}
          {step < LAST && (
            <button type="button" className="min-h-11 px-2 underline underline-offset-4" onClick={() => go(LAST)}>
              Pomiń wprowadzenie
            </button>
          )}
        </div>
      )}
    </>
  );
}

function Item({ index, title, text, children }: { index: number; title: string; text: string; children: React.ReactNode }) {
  return (
    <li className="recap-in card flex items-center gap-4 p-4" style={{ animationDelay: `${120 + index * 140}ms` }}>
      <span aria-hidden className="shrink-0">
        {children}
      </span>
      <span className="flex flex-col">
        <span className="font-extrabold">{title}</span>
        <span className="text-sm text-muted">{text}</span>
      </span>
    </li>
  );
}
