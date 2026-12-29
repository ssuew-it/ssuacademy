import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { LoadingState } from "@/components/loading-state";
import { SheetWarning } from "@/components/sheet-warning";
import { ForbiddenError } from "@/lib/auth/authorize";
import { getRepository } from "@/lib/repo";
import { getPilotProgress, type CommitteeProgress, type PilotProgress } from "@/lib/services/pilot";
import { getSessionEmail } from "@/lib/session";

export default function AdminProgressPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 pb-10 pt-6">
      <Suspense fallback={<LoadingState text="Liczę ukończenia…" animated={false} />}>
        <Content />
      </Suspense>
    </main>
  );
}

async function Content() {
  const email = await getSessionEmail();
  if (!email) redirect("/");

  let data: PilotProgress;
  try {
    data = await getPilotProgress(getRepository(), email);
  } catch (err) {
    if (err instanceof ForbiddenError) redirect("/");
    throw err;
  }

  return (
    <>
      <header className="flex flex-col gap-1">
        <BackLink href="/">Strona główna</BackLink>
        <h1 className="text-3xl font-extrabold tracking-tight">Postęp pilotażu</h1>
        <p className="text-sm text-muted">
          Semestr {data.semester}. Cel: 80% osób z oddanymi wszystkimi questami. Widać tylko liczbę oddanych zadań, bez ocen.
        </p>
      </header>

      <Suspense fallback={null}>
        <SheetWarning repo={getRepository()} />
      </Suspense>

      {data.committees.length === 0 && (
        <p className="card p-4 text-sm text-muted">Żadna Komisja nie ma jeszcze aktywnych questów.</p>
      )}
      {data.committees.map((c) => (
        <Committee key={`${c.committee}${c.trial}`} c={c} />
      ))}
      <Survey survey={data.survey} />
    </>
  );
}

function Committee({ c }: { c: CommitteeProgress }) {
  const left = c.target - c.completed;
  return (
    <section aria-label={`Komisja ${c.committee}${c.trial ? ", Świeżątka" : ""}`} className="card flex flex-col gap-3 p-4">
      <h2 className="text-lg font-extrabold">{c.committee}{c.trial && ": Świeżątka"}</h2>
      {c.people.length === 0 ? (
        <p className="text-sm text-muted">Brak aktywnych uczestników w zakładce Członkowie.</p>
      ) : (
        <>
          <p className="text-sm">
            <b>
              Ukończyło: {c.completed} z {c.people.length}
            </b>{" "}
            · w trakcie: {c.started} · bez startu: {c.people.length - c.completed - c.started}
          </p>
          <p className="text-sm text-muted">{left > 0 ? `Do celu brakuje: ${left}.` : "Cel osiągnięty."}</p>
          <ul className="flex flex-col divide-y divide-line text-sm">
            {c.people.map((p, i) => (
              <li key={i} className="flex justify-between gap-3 py-2">
                <span className="min-w-0 break-words">{p.name}</span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {p.submitted} z {c.totalQuests}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function Survey({ survey }: { survey: PilotProgress["survey"] }) {
  return (
    <section aria-label="Ankieta" className="card flex flex-col gap-3 p-4">
      <h2 className="text-lg font-extrabold">Ankieta</h2>
      {survey.count === 0 ? (
        <p className="text-sm text-muted">
          {survey.available
            ? "Nikt jeszcze nie wypełnił ankiety."
            : "Nie udało się odczytać zakładki Ankieta. Przed pierwszą odpowiedzią to normalne, bo zakładka powstaje razem z nią."}
        </p>
      ) : (
        <>
          <p className="text-sm">
            <b>Odpowiedzi: {survey.count}</b>
            {survey.average !== null && ` · średnia ocena: ${survey.average.toFixed(1).replace(".", ",")} na 5`}
          </p>
          <p className="text-sm text-muted">
            Czas: za mało {survey.timeFit["ZA MAŁO"]}, w sam raz {survey.timeFit["W SAM RAZ"]}, za dużo {survey.timeFit["ZA DUŻO"]}
          </p>
          <ul className="flex flex-col gap-2 text-sm">
            {survey.comments.map((c, i) => (
              <li key={i} className="whitespace-pre-line break-words rounded-xl bg-brand-soft px-3 py-2">
                {c.text}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
