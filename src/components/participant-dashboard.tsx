import Link from "next/link";
import { acceptConsentAction } from "@/app/actions";
import { Guide } from "@/components/guide";
import { ProgressBar, StatPill } from "@/components/progress";
import { CLAUSE_POINTS } from "@/lib/content/clause";
import type { Dashboard, QuestView } from "@/lib/services/participant";

const buttonClass =
  "inline-flex min-h-12 w-full items-center justify-center rounded-full bg-accent px-6 text-base font-bold text-accent-ink shadow-[0_3px_0_0_#c9a010] transition active:translate-y-[2px] active:shadow-none";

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
        <h1 className="text-2xl font-bold tracking-tight">Cześć, {data.fullName.split(" ")[0]}!</h1>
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
    <section className="flex flex-col gap-4 rounded-3xl border border-line bg-surface p-5">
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

      <section aria-label="Questy" className="flex flex-col gap-3">
        {data.quests.map((q) => (
          <QuestRow key={q.id} q={q} />
        ))}
        {data.quests.length === 0 && (
          <p className="rounded-2xl border border-line bg-surface p-4 text-sm text-muted">
            Twoja Komisja nie ma jeszcze aktywnych questów. Zajrzyj tu niedługo.
          </p>
        )}
      </section>

      <nav aria-label="Twoje materiały" className="grid grid-cols-2 gap-3">
        <Link
          href="/card"
          className="rounded-2xl border border-line bg-surface p-4 text-center text-sm font-semibold"
        >
          Moja karta rozwoju
        </Link>
        <Link
          href="/declarations"
          className="rounded-2xl border border-line bg-surface p-4 text-center text-sm font-semibold"
        >
          Co już potrafię
        </Link>
      </nav>
    </>
  );
}

function QuestRow({ q }: { q: QuestView }) {
  const base = "flex items-center gap-3 rounded-2xl border p-4 text-left";
  const badge = (text: string, tone: "done" | "open" | "locked") => (
    <span
      className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
        tone === "done"
          ? "bg-emerald-100 text-emerald-800"
          : tone === "open"
            ? "bg-accent text-accent-ink"
            : "bg-line text-muted"
      }`}
    >
      {text}
    </span>
  );
  const body = (
    <>
      <span
        aria-hidden
        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand text-sm font-bold text-white"
      >
        {q.order}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{q.title}</span>
        <span className="block text-xs text-muted">ok. {q.minutes} min</span>
      </span>
    </>
  );

  switch (q.lock.state) {
    case "open":
      return (
        <Link
          href={`/quest/${encodeURIComponent(q.id)}`}
          className={`${base} border-accent bg-surface shadow-[0_3px_0_0_#e6c24a] transition active:translate-y-[2px] active:shadow-none`}
        >
          {body}
          {badge("Zacznij", "open")}
        </Link>
      );
    case "done":
      return (
        <div className={`${base} border-line bg-surface`}>
          {body}
          {badge(
            q.reviewed
              ? "Oceniony"
              : q.gradingMode.toUpperCase() === "RUBRYKA"
                ? "Oddane, czeka na ocenę"
                : "Oddane",
            "done",
          )}
        </div>
      );
    case "locked_cooldown":
      return (
        <div className={`${base} border-line bg-surface opacity-70`}>
          {body}
          {badge("Jutro", "locked")}
        </div>
      );
    default:
      return (
        <div className={`${base} border-line bg-surface opacity-60`}>
          {body}
          {badge("Zablokowany", "locked")}
        </div>
      );
  }
}
