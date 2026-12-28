import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoadingState } from "@/components/loading-state";
import { Guide } from "@/components/guide";
import { Mascot } from "@/components/mascot";
import { ParticipantChrome, ParticipantShell } from "@/components/participant-shell";
import { ForbiddenError } from "@/lib/auth/authorize";
import { getRepository } from "@/lib/repo";
import { getSessionEmail } from "@/lib/session";
import { UserError } from "@/lib/services/participant";
import { getModule, type LessonRow } from "@/lib/services/learn";

export default function ModulePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pb-28 pt-6">
      {/* usePathname() w dolnej nawigacji na trasie z parametrem wymaga <Suspense>. */}
      <Suspense fallback={null}>
        <ParticipantChrome />
      </Suspense>
      <Suspense fallback={<LoadingState text="Nastukan otwiera moduł…" />}>
        <Content params={params} />
      </Suspense>
    </main>
  );
}

async function Content({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const email = await getSessionEmail();
  if (!email) redirect("/");

  let data: Awaited<ReturnType<typeof getModule>>;
  try {
    data = await getModule(getRepository(), email, decodeURIComponent(id));
  } catch (err) {
    if (err instanceof ForbiddenError) redirect("/");
    if (err instanceof UserError) {
      return (
        <div className="flex flex-col items-center gap-4 pt-10 text-center">
          <Mascot pose="mysli" size={160} animated />
          <p>{err.message}</p>
          <Link href="/learn" className="font-semibold underline underline-offset-4">
            Wróć do modułów
          </Link>
        </div>
      );
    }
    throw err;
  }

  const next = data.resting ? undefined : data.lessons.find((l) => l.lock === "open");
  return (
    <ParticipantShell stats={data.stats} chrome={false} progressLabel="Postęp w modułach">
      <header>
        <Link href="/learn" className="text-sm font-semibold text-muted underline underline-offset-4">
          Nauka
        </Link>
        <h1 className="text-3xl font-extrabold tracking-tight">{data.module.title}</h1>
        {data.module.description && <p className="text-muted">{data.module.description}</p>}
      </header>

      {data.resting && <Guide pose="spi" text={data.resting} size={96} animated />}

      {next && (
        <Link href={`/lesson/${encodeURIComponent(next.id)}`} className="btn" aria-label={`${data.module.done === 0 ? "Zacznij" : "Kontynuuj"}: ${next.title}`}>
          {data.module.done === 0 ? "Zacznij" : "Kontynuuj"}: {next.title}
        </Link>
      )}

      <ol aria-label="Lekcje" className="flex flex-col gap-3">
        {data.lessons.map((l, i) => (
          <LessonItem key={l.id} l={l} n={i + 1} resting={!!data.resting} />
        ))}
      </ol>
    </ParticipantShell>
  );
}

function LessonItem({ l, n, resting }: { l: LessonRow; n: number; resting: boolean }) {
  const waiting = resting && l.lock === "open";
  const label = l.lock === "done" ? "Ukończona, możesz powtórzyć" : waiting ? "Czeka na serduszko" : l.lock === "open" ? "Do zrobienia" : "Zablokowana";
  const body = (
    <>
      <span
        aria-hidden
        className={`grid h-12 w-12 shrink-0 place-items-center rounded-full text-lg font-extrabold shadow-[0_4px_0_0_rgb(0_0_0/0.18)] ${
          l.lock === "done" ? "bg-success text-white" : l.lock === "open" && !waiting ? "pulse-ring bg-accent text-accent-ink" : "bg-line text-muted"
        }`}
      >
        {l.lock === "done" ? "✓" : n}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className={`font-bold ${l.lock === "locked" || waiting ? "text-muted" : ""}`}>{l.title}</span>
        <span className="text-xs text-muted">
          {label}
          {l.minutes ? ` · ok. ${l.minutes} min` : ""}
        </span>
      </span>
    </>
  );
  return (
    <li>
      {l.lock === "locked" || waiting ? (
        <div className="card flex items-center gap-3 p-3 opacity-80">{body}</div>
      ) : (
        <Link href={`/lesson/${encodeURIComponent(l.id)}`} className="card flex items-center gap-3 p-3 hover:border-brand/40">
          {body}
        </Link>
      )}
    </li>
  );
}
