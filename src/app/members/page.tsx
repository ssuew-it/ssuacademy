import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { LoadingState } from "@/components/loading-state";
import { AddMemberForm, MemberActions } from "@/components/member-forms";
import { COMMITTEES, ForbiddenError } from "@/lib/auth/authorize";
import { committeeName } from "@/lib/content/committees";
import { isTrial } from "@/lib/domain/tracks";
import { getRepository } from "@/lib/repo";
import { getRoster, type Roster } from "@/lib/services/members";
import { getSessionEmail } from "@/lib/session";

type Search = Promise<{ k?: string }>;

export default function MembersPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 pb-10 pt-6">
      <Suspense fallback={<LoadingState text="Nastukan sprawdza listę…" animated={false} />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Content({ searchParams }: { searchParams: Search }) {
  const { k } = await searchParams;
  const email = await getSessionEmail();
  if (!email) redirect("/");

  let data: Roster;
  try {
    data = await getRoster(getRepository(), email, k);
  } catch (err) {
    if (err instanceof ForbiddenError) redirect("/");
    throw err;
  }

  return (
    <>
      <header className="flex flex-col gap-2">
        <BackLink href="/">Strona główna</BackLink>
        <h1 className="text-3xl font-extrabold tracking-tight">Osoby: {committeeName(data.committee)}</h1>
        <p className="text-sm text-muted">
          Dopisana osoba może się od razu zalogować kontem Samorządu i robić questy tej Komisji. Świeżątko zobaczy
          swoje zadania dopiero w dniu ich startu. Aplikacja sama nie wysyła
          zaproszeń, więc daj jej znać.
        </p>
      </header>

      {data.isSuperadmin && (
        <nav aria-label="Komisja" className="flex flex-wrap gap-2">
          {COMMITTEES.map((c) => (
            <Link
              key={c}
              href={`/members?k=${c}`}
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

      <AddMemberForm key={data.committee} committee={data.committee} />

      <section aria-labelledby="lista" className="flex flex-col gap-3">
        <h2 id="lista" className="text-xl font-extrabold">
          Na liście: {data.people.length}
        </h2>
        {data.people.length === 0 && <p className="card p-4 text-sm text-muted">Nikogo tu jeszcze nie ma. Dopisz pierwszą osobę powyżej.</p>}
        <ul className="flex flex-col gap-3">
          {data.people.map((p) => (
            <li key={p.email} className="card flex flex-col gap-3 p-4">
              <div className="min-w-0">
                <p className="break-words font-extrabold">{p.fullName}</p>
                <p className="break-all text-sm text-muted">{p.email}</p>
                <p className="text-sm">
                  {[
                    p.isLead ? "Członek Zarządu" : p.canReview ? "Uczestnik, pomaga w ocenianiu" : "Uczestnik",
                    p.track.toLowerCase(),
                    p.otherCommittees.length ? `także: ${p.otherCommittees.join(", ")}` : "",
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              {!p.isLead && (
                <MemberActions committee={data.committee} email={p.email} name={p.fullName} canReview={p.canReview} mayHelp={p.isMain && !isTrial(p.track)} />
              )}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
