import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoadingState } from "@/components/loading-state";
import { ParticipantChrome, ParticipantShell } from "@/components/participant-shell";
import { ForbiddenError } from "@/lib/auth/authorize";
import { getRepository } from "@/lib/repo";
import { getSessionEmail } from "@/lib/session";
import { getLearnHome, type ModuleCard } from "@/lib/services/learn";

export default function LearnPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pb-28 pt-6">
      <ParticipantChrome />
      <Suspense fallback={<LoadingState text="Nastukan układa moduły…" />}>
        <Content />
      </Suspense>
    </main>
  );
}

async function Content() {
  const email = await getSessionEmail();
  if (!email) redirect("/");

  let data: Awaited<ReturnType<typeof getLearnHome>>;
  try {
    data = await getLearnHome(getRepository(), email);
  } catch (err) {
    if (err instanceof ForbiddenError) redirect("/");
    throw err;
  }

  return (
    <ParticipantShell stats={data.stats} chrome={false} progressLabel="Postęp w modułach">
      <header>
        <p className="text-sm text-muted">SSU Academy</p>
        <h1 className="text-3xl font-extrabold tracking-tight">Nauka</h1>
      </header>

      {data.isMember && (
        <Link href="/" className="card flex flex-col gap-1 p-4 hover:border-brand/40">
          <span className="text-lg font-extrabold">Matryca Kompetencji</span>
          <span className="text-sm text-muted">Praktyczne questy i Twoja karta rozwoju</span>
        </Link>
      )}

      <section aria-label="Moduły" className="flex flex-col gap-3">
        {data.modules.map((m) => (
          <ModuleTile key={m.id} m={m} />
        ))}
        {data.modules.length === 0 && (
          <p className="card p-4 text-sm text-muted">Moduły nauki pojawią się tu niedługo.</p>
        )}
      </section>

      {data.isSuperadmin && (
        <Link href="/admin/modules" className="text-center text-sm font-semibold text-muted underline underline-offset-4">
          Zarządzaj modułami
        </Link>
      )}
    </ParticipantShell>
  );
}

function ModuleTile({ m }: { m: ModuleCard }) {
  const pct = m.total ? Math.round((m.done / m.total) * 100) : 0;
  const complete = m.done === m.total;
  return (
    <Link href={`/learn/${encodeURIComponent(m.id)}`} className="card flex flex-col gap-2 p-4 hover:border-brand/40">
      <span className="text-lg font-extrabold">{m.title}</span>
      {m.description && <span className="text-sm text-muted">{m.description}</span>}
      <div
        role="progressbar"
        aria-label={`Postęp w module ${m.title}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="h-3 overflow-hidden rounded-full bg-line"
      >
        <div className={`h-full rounded-full ${complete ? "bg-success" : "bg-accent"}`} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs font-semibold text-muted">
        {complete ? "Ukończony" : m.done === 0 ? "Do zrobienia" : "W trakcie"} · {m.done} z {m.total} lekcji
        {m.minutes ? ` · ok. ${m.minutes} min` : ""}
      </span>
    </Link>
  );
}
