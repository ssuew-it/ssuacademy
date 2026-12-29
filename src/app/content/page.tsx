import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { ContentCheck, VerdictBadge } from "@/components/content-check";
import { LinkedText } from "@/components/linked-text";
import { MaterialView } from "@/components/material-view";
import type { MaterialSlot } from "@/lib/domain/materials";
import { LoadingState } from "@/components/loading-state";
import { COMMITTEES, ForbiddenError } from "@/lib/auth/authorize";
import { committeeName } from "@/lib/content/committees";
import { getRepository } from "@/lib/repo";
import { getSessionEmail } from "@/lib/session";
import { getContentReview, type ContentReview, type LessonContent, type QuestContent } from "@/lib/services/content-review";

type Search = Promise<{ k?: string }>;

export default function ContentPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 pb-10 pt-6">
      <Suspense fallback={<LoadingState text="Nastukan zbiera zadania…" animated={false} />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Content({ searchParams }: { searchParams: Search }) {
  const { k } = await searchParams;
  const email = await getSessionEmail();
  if (!email) redirect("/");

  let data: ContentReview;
  try {
    data = await getContentReview(getRepository(), email, k);
  } catch (err) {
    if (err instanceof ForbiddenError) redirect("/");
    throw err;
  }
  const { approved, toFix, total } = data.progress;

  return (
    <>
      <header className="flex flex-col gap-2">
        <BackLink href="/">Strona główna</BackLink>
        <h1 className="text-3xl font-extrabold tracking-tight">Sprawdź treści: {committeeName(data.committee)}</h1>
        <p className="text-sm text-muted">
          Przy każdej pozycji kliknij „Zatwierdzam” albo „Do poprawy”. Uczestnicy nie widzą tej strony ani Twoich uwag, a
          zdanie możesz zmienić w każdej chwili.
        </p>
        <p className="font-bold">
          Zatwierdzone: {approved} z {total}
          {toFix > 0 && ` · do poprawy: ${toFix}`}
        </p>
      </header>

      {data.isSuperadmin && (
        <nav aria-label="Komisja" className="flex flex-wrap gap-2">
          {COMMITTEES.map((c) => (
            <Link
              key={c}
              href={`/content?k=${c}`}
              aria-current={c === data.committee ? "page" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border-2 px-4 text-sm font-bold ${
                c === data.committee ? "border-brand bg-brand text-white" : "border-line bg-surface"
              }`}
            >
              {committeeName(c)}
            </Link>
          ))}
        </nav>
      )}

      {data.allToFix.length > 0 && (
        <section aria-labelledby="do-poprawy" className="card flex flex-col gap-3 p-4">
          <h2 id="do-poprawy" className="text-lg font-extrabold">
            Wszystkie uwagi do poprawy: {data.allToFix.length}
          </h2>
          <ul className="flex flex-col gap-3 text-sm">
            {data.allToFix.map((n) => (
              <li key={`${n.target}-${n.author}`}>
                <span className="font-bold">{n.label}</span> <span className="text-muted">· {n.author}</span>
                <p className="whitespace-pre-line break-words">{n.text}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.questions.length > 0 && (
        <section aria-labelledby="pytania" className="card flex flex-col gap-2 p-4">
          <h2 id="pytania" className="text-lg font-extrabold">
            Tego nie wiemy na pewno
          </h2>
          <p className="text-sm text-muted">Odpowiedz w uwadze przy zadaniu, którego dotyczy pytanie.</p>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm">
            {data.questions.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="zadania" className="flex flex-col gap-3">
        <h2 id="zadania" className="text-xl font-extrabold">
          Zadania
        </h2>
        {data.quests.length === 0 && <p className="card p-4 text-sm text-muted">Ta Komisja nie ma jeszcze zadań.</p>}
        {data.quests.map((q) => (
          <Quest key={q.id} quest={q} />
        ))}
      </section>

      <section aria-labelledby="kompetencje" className="card flex flex-col gap-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="kompetencje" className="text-xl font-extrabold">
            Lista kompetencji
          </h2>
          <VerdictBadge verdict={data.competenciesReview.verdict} />
        </div>
        <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
          {data.competencies.map((c) => (
            <li key={c.id}>
              {c.name} <span className="text-muted">({c.measured ? "sprawdzana zadaniem" : "deklaracja uczestnika"})</span>
            </li>
          ))}
        </ul>
        <ContentCheck target={`competencies:${data.committee}`} label="Lista kompetencji" review={data.competenciesReview} />
      </section>

      <section id="moduly" aria-labelledby="moduly-tytul" className="flex scroll-mt-4 flex-col gap-3">
        <h2 id="moduly-tytul" className="text-xl font-extrabold">
          Moduły nauki
        </h2>
        <p className="text-sm text-muted">Wspólne dla wszystkich Komisji. W podglądzie nic się nie zapisuje.</p>
        {data.modules.map((m) => (
          <details key={m.id} className="card p-4">
            <summary className="min-h-11 cursor-pointer content-center font-extrabold">{m.title}</summary>
            <p className="mb-3 text-sm text-muted">{m.description}</p>
            <ul className="flex flex-col gap-5">
              {m.lessons.map((l) => (
                <Lesson key={l.id} lesson={l} />
              ))}
            </ul>
          </details>
        ))}
      </section>
    </>
  );
}

function Visibility({ active }: { active: boolean }) {
  return <>{active ? "widoczne dla uczestników" : "jeszcze ukryte przed uczestnikami"}</>;
}

function Lesson({ lesson: l }: { lesson: LessonContent }) {
  return (
    <li className="flex flex-col gap-2 border-t-2 border-line pt-3">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-bold">{l.title}</h3>
          <p className="text-xs text-muted">
            {l.minutes} min · <Visibility active={l.active} />
          </p>
        </div>
        <VerdictBadge verdict={l.review.verdict} />
      </div>
      <Link
        href={`/lesson/${encodeURIComponent(l.id)}?preview=1`}
        className="inline-flex min-h-11 items-center self-start font-semibold underline underline-offset-4"
        aria-label={`Otwórz podgląd lekcji ${l.title}`}
      >
        Otwórz podgląd
      </Link>
      <ContentCheck target={`lesson:${l.id}`} label={l.title} review={l.review} />
    </li>
  );
}

function Quest({ quest: q }: { quest: QuestContent }) {
  return (
    <details className="card p-4">
      <summary className="min-h-11 cursor-pointer">
        <span className="inline-flex w-[calc(100%-1.5rem)] items-start justify-between gap-3 align-top">
          <span>
            <span className="block font-extrabold">{q.title}</span>
            <span className="block text-xs text-muted">
              {q.trial && "dla Świeżątek · "}
              {q.minutes} min · <Visibility active={q.active} />
            </span>
          </span>
          <VerdictBadge verdict={q.review.verdict} />
        </span>
      </summary>

      <div className="mt-4 flex flex-col gap-5">
        <Part title="Polecenie">
          <p className="whitespace-pre-line break-words">
            <LinkedText text={q.prompt} />
          </p>
          {q.options.length > 0 && (
            <ul className="mt-2 list-disc pl-5">
              {q.options.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
          )}
        </Part>

        <Part title="Zdjęcie lub film">
          <Slot slot={q.material} />
        </Part>

        {q.scenarios.length > 0 && (
          <Part title={`Warianty: ${q.scenarios.length}`}>
            <p className="mb-2 text-muted">Każda osoba losuje jeden.</p>
            <div className="flex flex-col gap-4">
              {q.scenarios.map((s) => (
                <div key={s.id} className="flex flex-col gap-2">
                  <h4 className="font-bold">
                    {s.project} <span className="font-normal text-muted">({s.id}{s.active ? "" : ", wyłączony"})</span>
                  </h4>
                  <p className="whitespace-pre-line break-words rounded-2xl bg-brand-soft px-4 py-3">
                    <LinkedText text={s.message} />
                  </p>
                  {s.material.state !== "empty" && <Slot slot={s.material} />}
                  {s.reviewNote && (
                    <p className="whitespace-pre-line break-words rounded-2xl bg-accent/20 px-4 py-3">
                      <span className="font-bold">Klucz dla oceniających: </span>
                      <LinkedText text={s.reviewNote} />
                    </p>
                  )}
                </div>
              ))}
            </div>
          </Part>
        )}

        <Part title="Jak oceniamy">
          {q.criteria.length === 0 && <p className="text-muted">To zadanie nie ma jeszcze kryteriów oceny.</p>}
          <div className="flex flex-col gap-3">
            {q.criteria.map((c) => (
              <div key={c.id}>
                <h4 className="font-bold">{c.name}</h4>
                <ol className="flex flex-col gap-0.5">
                  {c.levels.map((l) => (
                    <li key={l.level}>
                      <span className="font-bold">{l.level}:</span> {l.description}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </Part>

        {q.competencies.length > 0 && (
          <Part title="Sprawdzane kompetencje">
            <p>{q.competencies.join(", ")}</p>
          </Part>
        )}

        <ContentCheck target={`quest:${q.id}`} label={q.title} review={q.review} />
      </div>
    </details>
  );
}

/** Miejsce na materiał. Puste widzi tylko osoba sprawdzająca treści, uczestnik nie widzi nic. */
function Slot({ slot }: { slot: MaterialSlot }) {
  if (slot.state === "empty")
    return (
      <p className="rounded-2xl border-2 border-dashed border-line px-4 py-3 text-muted">
        Na razie pusto i uczestnicy tego miejsca nie widzą. Masz pomysł na zdjęcie albo krótki film? Wklej link w uwadze
        pod zadaniem i napisz, co na nim widać.
      </p>
    );
  if (slot.state === "invalid")
    return (
      <p className="break-words rounded-2xl border-2 border-accent-deep bg-[#fff6d6] px-4 py-3">
        Tego wpisu nie da się pokazać: {slot.raw}. W arkuszu ma być cały link zaczynający się od https://.
      </p>
    );
  return (
    <div className="flex flex-col gap-2">
      <MaterialView material={slot.material} />
      {slot.needsDescription && <p className="text-muted">Brakuje opisu dla osób, które nie widzą obrazu.</p>}
    </div>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="text-sm">
      <h3 className="mb-1.5 text-base font-extrabold">{title}</h3>
      {children}
    </section>
  );
}
