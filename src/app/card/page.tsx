import { Suspense } from "react";
import { LoadingState } from "@/components/loading-state";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BadgeShelf } from "@/components/badge-shelf";
import { Guide } from "@/components/guide";
import { CommitteeSwitch } from "@/components/committee-switch";
import { ParticipantChrome, ParticipantShell } from "@/components/participant-shell";
import { StreakCalendar } from "@/components/streak-calendar";
import { ForbiddenError } from "@/lib/auth/authorize";
import { withCommittee } from "@/lib/content/committees";
import { streakCalendar } from "@/lib/domain/streak-calendar";
import { dayKey } from "@/lib/domain/time";
import { getRepository } from "@/lib/repo";
import { getSessionEmail } from "@/lib/session";
import { getBadges, type BadgeShelf as Shelf } from "@/lib/services/badges";
import { getShellStats } from "@/lib/services/participant";
import {
  getDevelopmentCard,
  type CardCompetency,
  type CardQuest,
  type DevelopmentCard,
} from "@/lib/services/development";

const LEVEL_NAME: Record<number, string> = { 1: "Początkujący", 2: "Samodzielny", 3: "Mocny" };
const EXP_NAME: Record<string, string> = { BRAK: "Brak", PODSTAWY: "Podstawy", ZAAWANSOWANY: "Zaawansowany" };
const GAP_TEXT: Record<string, string> = {
  BLIND_SPOT: "Byłeś/aś pewniejszy/a siebie, niż pokazał wynik. Warto to przećwiczyć.",
  UNDERESTIMATE: "Poszło Ci lepiej, niż się spodziewałeś/aś. Możesz sobie bardziej ufać.",
  CALIBRATED: "Twoja pewność dobrze pasuje do wyniku.",
};

type Search = Promise<{ k?: string }>;

export default function CardPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pb-28 pt-6">
      <ParticipantChrome />
      <Suspense fallback={<LoadingState text="Nastukan składa Twoją kartę…" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Content({ searchParams }: { searchParams: Search }) {
  const email = await getSessionEmail();
  if (!email) redirect("/");
  const { k } = await searchParams;

  const now = new Date();
  let card: DevelopmentCard;
  let stats: Awaited<ReturnType<typeof getShellStats>>;
  let shelf: Shelf;
  try {
    [card, stats, shelf] = await Promise.all([
      getDevelopmentCard(getRepository(), email, k),
      getShellStats(getRepository(), email, now, k),
      getBadges(getRepository(), email),
    ]);
  } catch (err) {
    if (err instanceof ForbiddenError) redirect("/");
    throw err;
  }
  // Bez zgody nie ma kart ani deklaracji: wracamy na ekran zgody.
  if (!stats.consented) redirect("/");

  const measured = card.competencies.filter((c) => c.measured);
  const declared = card.competencies.filter((c) => c.declared);
  const waiting = card.competencies.filter((c) => !c.measured && !c.declared);
  const empty = card.quests.length === 0;

  return (
    <ParticipantShell stats={stats} chrome={false}>
      <header>
        <Link href={withCommittee("/", stats.committee ?? "")} className="text-sm text-muted underline underline-offset-4">
          Strona główna
        </Link>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Twoja karta rozwoju</h1>
        <p className="text-sm text-muted">
          {card.fullName} · {card.semester}. To nie ocena, tylko mapa tego, co warto rozwijać. Widzisz ją
          tylko Ty, Twój Członek Zarządu i administrator.
        </p>
      </header>

      <CommitteeSwitch path="/card" current={stats.committee ?? ""} tabs={stats.committees ?? []} />

      <Guide
        animated
        pose={empty ? "mysli" : card.focus.length > 0 ? "wspiera" : "swietuje"}
        text={
          empty
            ? "Karta wypełni się, gdy reviewer oceni Twoje questy. Zajrzyj tu po ocenie."
            : card.focus.length > 0
              ? `Masz ${card.focus.length} ${card.focus.length === 1 ? "obszar" : "obszary"} do rozwoju. Zacznij od pierwszego.`
              : "Świetnie Ci poszło. Nie widzę pilnych obszarów do poprawy."
        }
      />

      <StreakCalendar weeks={streakCalendar(stats.activityDays ?? [], dayKey(now))} streak={stats.streak} />

      <BadgeShelf shelf={shelf} />

      {card.pendingQuests > 0 && !empty && (
        <p className="card px-4 py-3 text-sm text-muted">
          Jeszcze {card.pendingQuests} {card.pendingQuests === 1 ? "quest czeka" : "questy czekają"} na oddanie
          lub ocenę. Karta będzie dokładniejsza z każdym.
        </p>
      )}

      {card.focus.length > 0 && (
        <Section title="Zacznij od tego">
          {card.focus.map((c) => (
            <CompetencyRow key={c.id} c={c} />
          ))}
        </Section>
      )}

      {card.strengths.length > 0 && (
        <Section title="Twoje mocne strony">
          {card.strengths.map((c) => (
            <CompetencyRow key={c.id} c={c} />
          ))}
        </Section>
      )}

      {measured.length > 0 && (
        <Section title="Zmierzone questami">
          {measured.map((c) => (
            <CompetencyRow key={c.id} c={c} />
          ))}
        </Section>
      )}

      {declared.length > 0 && (
        <Section title="Zadeklarowane przez Ciebie" note="Bez weryfikacji, osobno od wyników z questów.">
          {declared.map((c) => (
            <CompetencyRow key={c.id} c={c} />
          ))}
        </Section>
      )}

      {waiting.length > 0 && (
        <p className="text-sm text-muted">
          Jeszcze bez danych: {waiting.map((c) => c.name).join(", ")}.
          {waiting.some((c) => c.method.toUpperCase() === "DEKLARACJA") && (
            <>
              {" "}
              <Link href={withCommittee("/declarations", stats.committee ?? "")} className="font-semibold underline underline-offset-4">
                Uzupełnij deklaracje
              </Link>
            </>
          )}
        </p>
      )}

      {card.quests.length > 0 && (
        <Section title="Szczegóły questów">
          {card.quests.map((q) => (
            <QuestDetail key={q.questId} q={q} />
          ))}
        </Section>
      )}
    </ParticipantShell>
  );
}

function Section({ title, note, children }: { title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <div>
        <h2 className="text-lg font-bold">{title}</h2>
        {note && <p className="text-xs text-muted">{note}</p>}
      </div>
      {children}
    </section>
  );
}

function CompetencyRow({ c }: { c: CardCompetency }) {
  return (
    <div className="flex flex-col gap-1 card p-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className="font-semibold">{c.name}</span>
        {c.measured && (
          <span className="shrink-0 rounded-full bg-brand px-2.5 py-0.5 text-xs font-semibold text-white">
            {c.measured.level}/3 · {LEVEL_NAME[c.measured.level]}
          </span>
        )}
        {!c.measured && c.declared && (
          <span className="shrink-0 rounded-full bg-line px-2.5 py-0.5 text-xs font-semibold">
            {EXP_NAME[c.declared.experience]}
          </span>
        )}
      </div>
      <p className="text-xs text-muted">{c.cluster}</p>
      {c.measured && <p className="text-sm leading-snug">{GAP_TEXT[c.measured.gapKind]}</p>}
      {c.declared?.wantsToGrow && <p className="text-xs font-semibold">Chcesz się w tym rozwijać</p>}
    </div>
  );
}

function QuestDetail({ q }: { q: CardQuest }) {
  return (
    <details className="card p-4">
      <summary className="cursor-pointer font-semibold">
        {q.title} <span className="font-normal text-muted">· średnia {q.average.toFixed(2)} z 3</span>
      </summary>
      <ul className="mt-3 flex flex-col gap-3 text-sm">
        {q.criteria.map((c) => (
          <li key={c.name}>
            <p className="font-semibold">
              {c.name}: {c.level}/3
            </p>
            {c.description && <p className="text-muted">{c.description}</p>}
            {c.comment && <p className="mt-1 rounded-xl bg-accent/20 px-3 py-2">Komentarz: {c.comment}</p>}
          </li>
        ))}
      </ul>
      {q.examples.length > 0 && (
        <div className="mt-3 border-t border-line pt-3 text-sm">
          <p className="font-semibold">Jak może wyglądać dobra praca</p>
          <ul className="mt-1 flex flex-col gap-1">
            {q.examples.map((e) => (
              <li key={e.ref + e.description}>
                {/^https?:\/\//i.test(e.ref) ? (
                  <a href={e.ref} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">
                    {e.description || e.ref}
                  </a>
                ) : (
                  e.description
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </details>
  );
}
