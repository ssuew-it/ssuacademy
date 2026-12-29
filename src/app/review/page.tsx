import { Suspense } from "react";
import { BackLink } from "@/components/back-link";
import { LoadingState } from "@/components/loading-state";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Mascot } from "@/components/mascot";
import { COMMITTEES, ForbiddenError } from "@/lib/auth/authorize";
import { getRepository } from "@/lib/repo";
import { getSessionEmail } from "@/lib/session";
import {
  getRevealed,
  getReviewQueue,
  type QueueGroup,
  type RevealedRow,
  type ReviewQueue,
} from "@/lib/services/review";

export default function ReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ k?: string }>;
}) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pb-10 pt-6">
      <Suspense fallback={<LoadingState text="Nastukan układa kolejkę…" animated={false} />}>
        <ReviewContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function ReviewContent({ searchParams }: { searchParams: Promise<{ k?: string }> }) {
  const { k } = await searchParams;
  const email = await getSessionEmail();
  if (!email) redirect("/");

  let queue: ReviewQueue;
  let revealed: RevealedRow[];
  try {
    const repo = getRepository();
    queue = await getReviewQueue(repo, email, k);
    revealed = await getRevealed(repo, email, k);
  } catch (err) {
    if (err instanceof ForbiddenError) redirect("/");
    throw err;
  }

  const pendingTotal = queue.groups.reduce((n, g) => n + g.pending.length, 0);

  return (
    <>
      <header>
        <BackLink href="/">Strona główna</BackLink>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Ocenianie: {queue.committee}</h1>
        <p className="text-sm text-muted">
          {queue.seesNames
            ? "Oceniasz anonimowo. Nazwiska odsłonią się, gdy cała partia questa będzie oceniona."
            : "Oceniasz anonimowo. Nazwiska autorów i wyniki zobaczy tylko Członek Zarządu."}
        </p>
      </header>

      {queue.seesHeatmap && (
        <Link href={`/heatmap?k=${queue.committee}`} className="btn-quiet self-start text-sm">
          Heatmapa Komisji
        </Link>
      )}

      {queue.isSuperadmin && (
        <nav aria-label="Komisja" className="flex flex-wrap gap-2">
          {COMMITTEES.map((c) => (
            <Link
              key={c}
              href={`/review?k=${c}`}
              className={`rounded-full border-2 px-3 py-1.5 text-xs font-bold ${
                c === queue.committee ? "border-brand bg-brand text-white" : "border-line bg-surface"
              }`}
            >
              {c}
            </Link>
          ))}
        </nav>
      )}

      {pendingTotal === 0 && !queue.groups.some((g) => g.locked) && (
        <div className="flex flex-col items-center gap-3 card p-6 text-center">
          <Mascot pose="spi" size={120} />
          <p className="text-sm text-muted">Nic teraz nie czeka na ocenę. Możesz odpocząć.</p>
        </div>
      )}

      {queue.groups.map((g) => (
        <Group key={g.questId} g={g} />
      ))}

      {revealed.length > 0 && <Revealed rows={revealed} />}
    </>
  );
}

function Group({ g }: { g: QueueGroup }) {
  return (
    <section className="flex flex-col gap-2.5 card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="font-bold">
          {g.order}. {g.title}
          {g.trial && <span className="ml-2 inline-block whitespace-nowrap rounded-full bg-brand-soft px-2 py-0.5 align-middle text-xs font-bold">Świeżątka</span>}
        </h2>
        <span className="text-xs text-muted">
          {g.locked ? "zablokowane" : `do oceny: ${g.pending.length} · ocenione: ${g.rated}`}
        </span>
      </div>
      {g.pending.length > 0 ? (
        <ul className="flex flex-wrap gap-2">
          {g.pending.map((p) => (
            <li key={p.id}>
              <Link
                href={`/review/${p.id}`}
                className="inline-flex min-h-10 items-center rounded-full bg-accent px-4 text-sm font-bold text-accent-ink"
              >
                #{p.code}
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">
          {g.locked
            ? "Najpierw oddaj własne rozwiązanie tego questa. Potem ocenisz prace innych."
            : g.batchComplete
              ? "Partia oceniona."
              : "Brak zgłoszeń."}
        </p>
      )}
    </section>
  );
}

function Revealed({ rows }: { rows: RevealedRow[] }) {
  const byQuest = new Map<string, RevealedRow[]>();
  for (const r of rows) byQuest.set(r.questId, [...(byQuest.get(r.questId) ?? []), r]);
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">Odsłonięte wyniki</h2>
      {[...byQuest.entries()].map(([questId, list]) => (
        <div key={questId} className="card p-4">
          <h3 className="mb-2 font-semibold">
            {questId} · {list[0].questTitle}
          </h3>
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-muted">
              <tr>
                <th className="pb-1 font-medium">Osoba</th>
                <th className="pb-1 font-medium">Ścieżka</th>
                <th className="pb-1 text-right font-medium">Średnia 1–3</th>
              </tr>
            </thead>
            <tbody>
              {list
                .sort((a, b) => b.average - a.average)
                .map((r) => (
                  <tr key={r.code} className="border-t border-line">
                    <td className="py-1.5">{r.fullName}</td>
                    <td className="py-1.5 text-muted">{r.track || "-"}</td>
                    <td className="py-1.5 text-right font-semibold tabular-nums">{r.average.toFixed(2)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      ))}
    </section>
  );
}
