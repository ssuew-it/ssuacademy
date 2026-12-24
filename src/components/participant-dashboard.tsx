import Link from "next/link";
import { acceptConsentAction } from "@/app/actions";
import { CommitteeSwitch } from "@/components/committee-switch";
import { Guide } from "@/components/guide";
import { ParticipantShell } from "@/components/participant-shell";
import { CLAUSE_POINTS } from "@/lib/content/clause";
import { withCommittee } from "@/lib/content/committees";
import { shellStatsOf, type Dashboard, type QuestView } from "@/lib/services/participant";

const buttonClass = "btn";

export function ParticipantDashboard({
  data,
  canReview = false,
  isSuperadmin = false,
}: {
  data: Dashboard;
  canReview?: boolean;
  isSuperadmin?: boolean;
}) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pb-28 pt-6">
      <ParticipantShell stats={shellStatsOf(data)}>
      <header>
        <p className="text-sm text-muted">SSU Academy · {data.semester}</p>
        <h1 className="text-3xl font-extrabold tracking-tight">Cześć, {data.fullName.split(" ")[0]}!</h1>
      </header>

      <Guide pose={data.guide.pose} text={data.guide.text} animated idleSleep welcomeBack />

      {!data.consented ? <Consent data={data} /> : <Quests data={data} />}

      {canReview && (
        <Link
          href="/review"
          className="text-center text-sm font-semibold text-muted underline underline-offset-4"
        >
          Przejdź do oceniania
        </Link>
      )}
      {isSuperadmin && (
        <Link
          href="/admin/progress"
          className="text-center text-sm font-semibold text-muted underline underline-offset-4"
        >
          Postęp pilotażu
        </Link>
      )}
      </ParticipantShell>
    </main>
  );
}

function Consent({ data }: { data: Dashboard }) {
  return (
    <section className="card flex flex-col gap-4 p-5">
      <h2 className="text-lg font-bold">Zanim zaczniemy</h2>
      <p className="text-sm text-muted">
        {data.quests.length} krótkich questów, łącznie ok. {data.estimatedMinutes} minut,
        rozłożonych na kilka dni.
      </p>
      <ul className="flex flex-col gap-2.5 text-sm leading-snug">
        {CLAUSE_POINTS.map((p) => (
          <li key={p} className="flex gap-2.5">
            <span aria-hidden className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
            {p}
          </li>
        ))}
      </ul>
      <form action={acceptConsentAction}>
        <button className={buttonClass}>Rozumiem, zaczynam</button>
      </form>
    </section>
  );
}

function Quests({ data }: { data: Dashboard }) {
  const next = data.quests.find((q) => q.lock.state === "open");
  return (
    <>
      <CommitteeSwitch path="/" current={data.committee} tabs={data.committees} />

      {data.quests.length > 0 && (
        <p className="text-sm font-semibold text-muted">
          Ukończone questy: {data.submitted} z {data.quests.length}
          {data.streak.alive ? "" : " · seria zaczyna się dziś"}
        </p>
      )}

      {data.surveyOpen && (
        <section className="card flex flex-col gap-3 p-5">
          <h2 className="text-lg font-bold">Jak było?</h2>
          <p className="text-sm text-muted">Trzy krótkie pytania o questy. Dostaniesz za nie 10 punktów.</p>
          <Link href={withCommittee("/survey", data.committee)} className="btn">
            Powiedz, co poprawić
          </Link>
        </section>
      )}

      {next && (
        <Link
          href={`/quest/${encodeURIComponent(next.id)}`}
          className="btn"
          aria-label={`Zacznij quest ${next.order}: ${next.title}`}
        >
          Zacznij: {next.title}
        </Link>
      )}

      <section aria-label="Ścieżka questów">
        <ol className="flex flex-col">
          {data.quests.map((q, i) => (
            <QuestRow key={q.id} q={q} index={i} last={i === data.quests.length - 1} />
          ))}
        </ol>
        {data.quests.length === 0 && (
          <p className="card p-4 text-sm text-muted">
            Twoja Komisja nie ma jeszcze aktywnych questów. Zajrzyj tu niedługo.
          </p>
        )}
      </section>

      <nav aria-label="Twoje materiały" className="grid grid-cols-2 gap-3">
        <Link href={withCommittee("/card", data.committee)} className="btn-quiet text-center text-sm">
          Moja karta rozwoju
        </Link>
        <Link href={withCommittee("/declarations", data.committee)} className="btn-quiet text-center text-sm">
          Co już potrafię
        </Link>
      </nav>
    </>
  );
}

function Check() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

function Lock() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden fill="currentColor">
      <path d="M7 10V8a5 5 0 0 1 10 0v2h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h1Zm2 0h6V8a3 3 0 0 0-6 0v2Z" />
    </svg>
  );
}

// Ścieżka jako fala: węzły naprzemiennie z lewej, ze środka i z prawej, połączone linią.
// Stan zawsze też opisany tekstem pod węzłem.
const WAVE = [50, 72, 50, 28];
const ROW_H = 112;

function QuestRow({ q, index, last }: { q: QuestView; index: number; last: boolean }) {
  const state = q.lock.state;
  const done = state === "done";
  const open = state === "open";
  const x = WAVE[index % WAVE.length];
  const nextX = WAVE[(index + 1) % WAVE.length];
  const label = open
    ? "Do zrobienia"
    : done
      ? q.reviewed
        ? "Oceniony"
        : q.gradingMode.toUpperCase() === "RUBRYKA"
          ? "Oddane, czeka na ocenę"
          : "Oddane"
      : state === "locked_cooldown"
        ? "Odblokuje się jutro"
        : "Zablokowany";

  const inner = (
    <span
      className="absolute top-0 flex w-40 -translate-x-1/2 flex-col items-center text-center"
      style={{ left: `${x}%` }}
    >
      <span
        aria-hidden
        className={`relative z-10 grid h-14 w-14 shrink-0 place-items-center rounded-full text-lg font-extrabold shadow-[0_4px_0_0_rgb(0_0_0/0.18)] ${
          done
            ? "bg-success text-white"
            : open
              ? "pulse-ring bg-accent text-accent-ink"
              : "bg-line text-muted"
        }`}
      >
        {done ? <Check /> : open ? q.order : <Lock />}
      </span>
      <span className="mt-1 flex w-full flex-col rounded-lg bg-surface/90 px-2 py-0.5">
        <span className={`block truncate text-sm font-bold ${open || done ? "" : "text-muted"}`}>{q.title}</span>
        <span className="block text-xs text-muted">
          {label} · ok. {q.minutes} min
        </span>
      </span>
    </span>
  );

  return (
    <li className="relative" style={{ height: ROW_H }}>
      {!last && (
        <svg aria-hidden className="absolute inset-x-0 top-7 w-full" height={ROW_H} preserveAspectRatio="none">
          <line
            x1={`${x}%`}
            y1="0"
            x2={`${nextX}%`}
            y2={ROW_H}
            strokeWidth="6"
            strokeLinecap="round"
            className={done ? "stroke-success" : "stroke-brand/25"}
          />
        </svg>
      )}
      {open ? (
        <Link
          href={`/quest/${encodeURIComponent(q.id)}`}
          aria-label={`Zacznij quest ${q.order}: ${q.title}`}
          className="absolute inset-0 rounded-xl"
        >
          {inner}
        </Link>
      ) : (
        inner
      )}
    </li>
  );
}
