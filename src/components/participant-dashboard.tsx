import Link from "next/link";
import { acceptConsentAction } from "@/app/actions";
import { Guide } from "@/components/guide";
import { ProgressBar, StatPill } from "@/components/progress";
import { CLAUSE_POINTS } from "@/lib/content/clause";
import type { Dashboard, QuestView } from "@/lib/services/participant";

const buttonClass = "btn";

export function ParticipantDashboard({
  data,
  canReview = false,
}: {
  data: Dashboard;
  canReview?: boolean;
}) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pb-10 pt-6">
      <header>
        <p className="text-sm text-muted">SSU Academy · {data.semester}</p>
        <h1 className="text-3xl font-extrabold tracking-tight">Cześć, {data.fullName.split(" ")[0]}!</h1>
      </header>

      <Guide pose={data.guide.pose} text={data.guide.text} />

      {!data.consented ? <Consent data={data} /> : <Quests data={data} />}

      {canReview && (
        <Link
          href="/review"
          className="text-center text-sm font-semibold text-muted underline underline-offset-4"
        >
          Przejdź do oceniania
        </Link>
      )}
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
      <div className="flex gap-3">
        <StatPill
          kind="streak"
          value={data.streak.alive ? data.streak.current : 0}
          caption={data.streak.alive ? "dni serii" : "seria zaczyna się dziś"}
          dim={!data.streak.alive}
        />
        <StatPill kind="points" value={data.points} caption="punktów" />
      </div>

      <ProgressBar
        value={data.progress}
        label={`Postęp: ${data.submitted} z ${data.quests.length} questów`}
      />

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
            <QuestRow key={q.id} q={q} last={i === data.quests.length - 1} />
          ))}
        </ol>
        {data.quests.length === 0 && (
          <p className="card p-4 text-sm text-muted">
            Twoja Komisja nie ma jeszcze aktywnych questów. Zajrzyj tu niedługo.
          </p>
        )}
      </section>

      <nav aria-label="Twoje materiały" className="grid grid-cols-2 gap-3">
        <Link href="/card" className="btn-quiet text-center text-sm">
          Moja karta rozwoju
        </Link>
        <Link href="/declarations" className="btn-quiet text-center text-sm">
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

// Ścieżka: węzeł (stan) połączony linią z następnym. Stan zawsze też opisany tekstem.
function QuestRow({ q, last }: { q: QuestView; last: boolean }) {
  const state = q.lock.state;
  const done = state === "done";
  const open = state === "open";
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

  const node = (
    <span
      aria-hidden
      className={`relative z-10 grid h-11 w-11 shrink-0 place-items-center rounded-full text-base font-extrabold ${
        done
          ? "bg-success text-white"
          : open
            ? "pulse-ring bg-accent text-accent-ink"
            : "bg-line text-muted"
      }`}
    >
      {done ? <Check /> : open ? q.order : <Lock />}
    </span>
  );

  const text = (
    <span className="min-w-0 flex-1 py-3">
      <span className={`block truncate font-bold ${open || done ? "" : "text-muted"}`}>{q.title}</span>
      <span className="block text-sm text-muted">
        {label} · ok. {q.minutes} min
      </span>
    </span>
  );

  const rail = !last && (
    <span
      aria-hidden
      className={`absolute left-[21px] top-11 -bottom-0 w-1 rounded-full ${done ? "bg-success" : "bg-line"}`}
    />
  );

  const inner = (
    <>
      {rail}
      {node}
      {text}
    </>
  );
  const cls = "relative flex items-center gap-3 pb-1";

  return (
    <li>
      {open ? (
        <Link href={`/quest/${encodeURIComponent(q.id)}`} className={`${cls} rounded-xl hover:bg-brand-soft`}>
          {inner}
        </Link>
      ) : (
        <div className={cls}>{inner}</div>
      )}
    </li>
  );
}
