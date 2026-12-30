import { z } from "zod";
import { authorize, committeesOf, type Committee } from "../auth/authorize.ts";
import {
  EXPERIENCE_LEVELS,
  MIN_GROUP_SIZE,
  aggregateCompetencies,
  experienceScore,
  mean,
  type CompetencyOutcome,
  type Experience,
  type GapKind,
  type QuestOutcome,
} from "../domain/competency.ts";
import { EVENT_POINTS } from "../domain/gamification.ts";
import { isTrial, questsForTrack } from "../domain/tracks.ts";
import type { Repository } from "../repo/repository.ts";
import type { Row } from "../repo/schema.ts";
import { UserError, pickCommittee } from "./participant.ts";
import { criteriaFor, resolveReviewScope, weightedAverage } from "./review.ts";

// Faza 4 (SPEC sekcja 5, 6 i 10): karta rozwoju uczestnika, deklaracje doświadczenia
// i heatmapa Komisji. Wyniki są WYLICZANE z ocen, a nie przechowywane, więc nie
// mogą się rozjechać z arkuszem. Zmierzone i zadeklarowane to osobne warstwy.

const isTrue = (v: string) => ["true", "tak", "1"].includes(v.trim().toLowerCase());
const splitIds = (v: string) => v.split(/[,;\s]+/).map((s) => s.trim()).filter(Boolean);
const round2 = (n: number) => Math.round(n * 100) / 100;

async function load(repo: Repository) {
  const [competencies, quests, submissions, ratings, rubrics, declarations, examples, members, config, events] =
    await Promise.all([
      repo.readAll("competencies"),
      repo.readAll("quests"),
      repo.readAll("submissions"),
      repo.readAll("ratings"),
      repo.readAll("rubrics"),
      repo.readAll("declarations"),
      repo.readAll("examples"),
      repo.readAll("members"),
      repo.readAll("config"),
      repo.readAll("events"),
    ]);
  return {
    competencies,
    quests,
    submissions,
    ratings,
    rubrics,
    declarations,
    examples,
    members,
    events,
    semester: config[0]?.semester || "bieżący",
  };
}
type Data = Awaited<ReturnType<typeof load>>;

/** Pierwsze zgłoszenie danego questa w semestrze (zgodnie z dedupem w participant.ts). */
function firstSubmissions(data: Data, email: string): Map<string, Row<"submissions">> {
  const out = new Map<string, Row<"submissions">>();
  for (const s of data.submissions) {
    if (s.email.toLowerCase() === email && s.semester === data.semester && !out.has(s.questId)) {
      out.set(s.questId, s);
    }
  }
  return out;
}

interface RatedQuest {
  quest: Row<"quests">;
  submission: Row<"submissions">;
  average: number;
}

function ratedQuests(data: Data, email: string): RatedQuest[] {
  const out: RatedQuest[] = [];
  for (const [questId, submission] of firstSubmissions(data, email)) {
    const quest = data.quests.find((q) => q.id === questId);
    if (!quest) continue;
    const mine = data.ratings.filter((r) => r.submissionId === submission.id);
    const average = weightedAverage(mine, criteriaFor(data.rubrics, questId));
    if (average !== null) out.push({ quest, submission, average });
  }
  return out;
}

function outcomesFor(data: Data, email: string): Map<string, CompetencyOutcome> {
  const list: QuestOutcome[] = ratedQuests(data, email).map(({ quest, submission, average }) => ({
    questId: quest.id,
    competencyIds: splitIds(quest.competencyIds),
    average,
    confidence: Number(submission.confidenceBefore) || 3,
  }));
  return aggregateCompetencies(list);
}

/** Ostatnia deklaracja danej kompetencji wygrywa (zakładka jest tylko dopisywana). */
function latestDeclarations(data: Data, email: string): Map<string, Row<"declarations">> {
  const out = new Map<string, Row<"declarations">>();
  for (const d of data.declarations) {
    if (d.email.toLowerCase() === email && d.semester === data.semester) out.set(d.competencyId, d);
  }
  return out;
}

// ---------------------------------------------------------------- karta rozwoju

export interface CardCriterion {
  name: string;
  level: number;
  description: string;
  comment: string;
}

export interface CardQuest {
  questId: string;
  title: string;
  average: number;
  confidence: number;
  criteria: CardCriterion[];
  examples: { description: string; ref: string }[];
}

export interface CardCompetency {
  id: string;
  name: string;
  cluster: string;
  method: string;
  /** Wynik zmierzony questami; null, gdy jeszcze nieoceniony albo kompetencja jest deklaratywna. */
  measured: { level: 1 | 2 | 3; average: number; avgConfidence: number; gap: number; gapKind: GapKind } | null;
  declared: { experience: Experience; wantsToGrow: boolean } | null;
}

export interface DevelopmentCard {
  fullName: string;
  committee: string;
  semester: string;
  quests: CardQuest[];
  competencies: CardCompetency[];
  /** Kompetencje do rozwoju: poziom 1 albo ślepa plamka, od najpilniejszych. */
  focus: CardCompetency[];
  strengths: CardCompetency[];
  pendingQuests: number;
}

export async function getDevelopmentCard(
  repo: Repository,
  email: string | null | undefined,
  committeeParam?: string,
): Promise<DevelopmentCard> {
  // Karta jest zawsze własna: uczestnik widzi wyłącznie swoje dane (bez parametru e-mail).
  const actor = await authorize(repo, email, { role: "participant" }, "card");
  const data = await load(repo);
  const committee = pickCommittee(actor, committeeParam);
  const outcomes = outcomesFor(data, actor.email);
  const declared = latestDeclarations(data, actor.email);

  const quests: CardQuest[] = ratedQuests(data, actor.email)
    .sort((a, b) => Number(a.quest.order) - Number(b.quest.order))
    .map(({ quest, submission, average }) => {
      const mine = data.ratings.filter((r) => r.submissionId === submission.id);
      const criteria = criteriaFor(data.rubrics, quest.id).map((c) => {
        const given = mine.find((r) => r.criterionId === c.id);
        const level = Number(given?.level) || 0;
        return {
          name: c.name,
          level,
          description: c.levels.find((l) => l.level === level)?.description ?? "",
          comment: given?.comment ?? "",
        };
      });
      return {
        questId: quest.id,
        title: quest.title,
        average: round2(average),
        confidence: Number(submission.confidenceBefore) || 0,
        criteria,
        examples: data.examples
          .filter((e) => e.questId === quest.id)
          .map((e) => ({ description: e.description, ref: e.ref })),
      };
    });

  const competencies: CardCompetency[] = data.competencies
    .filter((c) => c.committee.toUpperCase() === committee)
    .map((c) => {
      const o = outcomes.get(c.id);
      const d = declared.get(c.id);
      const exp = d && (EXPERIENCE_LEVELS as readonly string[]).includes(d.experience) ? (d.experience as Experience) : null;
      return {
        id: c.id,
        name: c.name,
        cluster: c.cluster,
        method: c.method,
        measured: o
          ? { level: o.level, average: o.average, avgConfidence: o.avgConfidence, gap: o.gap, gapKind: o.gapKind }
          : null,
        declared: d && exp ? { experience: exp, wantsToGrow: isTrue(d.wantsToGrow) } : null,
      };
    });

  const measured = competencies.filter((c) => c.measured);
  const priority = (c: CardCompetency) =>
    (c.measured!.gapKind === "BLIND_SPOT" ? 0 : 1) * 10 + c.measured!.level;
  const focus = measured
    .filter((c) => c.measured!.level === 1 || c.measured!.gapKind === "BLIND_SPOT")
    .sort((a, b) => priority(a) - priority(b))
    .slice(0, 3);
  const strengths = measured
    .filter((c) => c.measured!.level === 3 && c.measured!.gapKind !== "BLIND_SPOT")
    .slice(0, 3);

  const myQuests = questsForTrack(data.quests, actor.member?.track).filter((q) => q.committee.toUpperCase() === committee && isTrue(q.active));
  const rated = new Set(quests.map((q) => q.questId));
  const pendingQuests = myQuests.filter((q) => !rated.has(q.id)).length;

  return {
    fullName: actor.member?.fullName || actor.email,
    committee,
    semester: data.semester,
    quests,
    competencies,
    focus,
    strengths,
    pendingQuests,
  };
}

// ---------------------------------------------------------------- deklaracje

export interface DeclarationItem {
  competencyId: string;
  name: string;
  cluster: string;
  experience: Experience | null;
  wantsToGrow: boolean;
}

export async function getDeclarations(
  repo: Repository,
  email: string | null | undefined,
  committeeParam?: string,
): Promise<{ items: DeclarationItem[]; done: boolean }> {
  const actor = await authorize(repo, email, { role: "participant" }, "declarations");
  const data = await load(repo);
  const committee = pickCommittee(actor, committeeParam);
  const current = latestDeclarations(data, actor.email);
  const items = data.competencies
    .filter((c) => c.committee.toUpperCase() === committee && c.method.toUpperCase() === "DEKLARACJA")
    .map((c) => {
      const d = current.get(c.id);
      const exp = d?.experience as Experience | undefined;
      return {
        competencyId: c.id,
        name: c.name,
        cluster: c.cluster,
        experience: exp && (EXPERIENCE_LEVELS as readonly string[]).includes(exp) ? exp : null,
        wantsToGrow: d ? isTrue(d.wantsToGrow) : false,
      };
    });
  return { items, done: items.length > 0 && items.every((i) => i.experience !== null) };
}

const declarationsSchema = z.object({
  items: z
    .array(
      z.object({
        competencyId: z.string().min(1),
        experience: z.enum(EXPERIENCE_LEVELS),
        wantsToGrow: z.boolean(),
      }),
    )
    .min(1),
});
export type DeclarationsInput = z.input<typeof declarationsSchema>;

export async function saveDeclarations(
  repo: Repository,
  email: string | null | undefined,
  input: DeclarationsInput,
  now = new Date(),
): Promise<{ pointsEarned: number }> {
  const actor = await authorize(repo, email, { role: "participant" }, "declarations:save");
  const parsed = declarationsSchema.safeParse(input);
  if (!parsed.success) throw new UserError("Wybierz poziom doświadczenia przy każdej pozycji.");

  const data = await load(repo);
  // Komisję wyznacza pierwsza pozycja, a dostęp do niej sprawdza pickCommittee.
  const first = parsed.data.items[0].competencyId;
  const committee = pickCommittee(actor, data.competencies.find((c) => c.id === first)?.committee);
  const allowed = new Set(
    data.competencies
      .filter((c) => c.committee.toUpperCase() === committee && c.method.toUpperCase() === "DEKLARACJA")
      .map((c) => c.id),
  );
  const given = new Map(parsed.data.items.map((i) => [i.competencyId, i]));
  if (allowed.size === 0) throw new UserError("Twoja Komisja nie ma deklaracji do wypełnienia.");
  if (parsed.data.items.some((i) => !allowed.has(i.competencyId)) || [...allowed].some((id) => !given.has(id))) {
    throw new UserError("Uzupełnij wszystkie pozycje z listy.");
  }

  await repo.append("declarations", [...allowed].map((id) => {
    const i = given.get(id)!;
    return {
      email: actor.email,
      competencyId: id,
      experience: i.experience,
      wantsToGrow: i.wantsToGrow ? "TRUE" : "FALSE",
      semester: data.semester,
    };
  }));

  // Punkty za krok (nie za jakość) tylko za pierwsze wypełnienie w semestrze.
  const already = data.events.some(
    (e) => e.email.toLowerCase() === actor.email && e.type === "DECLARATIONS",
  );
  if (already) return { pointsEarned: 0 };
  await repo.append("events", {
    id: crypto.randomUUID(),
    email: actor.email,
    type: "DECLARATIONS",
    points: String(EVENT_POINTS.DECLARATIONS),
    at: now.toISOString(),
    meta: JSON.stringify({ semester: data.semester }),
  });
  return { pointsEarned: EVENT_POINTS.DECLARATIONS };
}

// ---------------------------------------------------------------- heatmapa

export interface HeatCell {
  competencyId: string;
  name: string;
  cluster: string;
  method: string;
  /** Warstwa ZMIERZONA: średni poziom 1..3 i liczba osób. null = za mało danych (< MIN_GROUP_SIZE). */
  measured: { n: number; level: number | null };
  /** Warstwa ZADEKLAROWANA: średnie doświadczenie 0..2 i liczba osób. */
  declared: { n: number; level: number | null; wantToGrow: number | null };
  /** Odsetek osób ze ślepą plamką wśród zmierzonych. */
  blindSpotShare: number | null;
}

export interface Heatmap {
  committee: Committee;
  isSuperadmin: boolean;
  participants: number;
  minGroupSize: number;
  cells: HeatCell[];
}

/**
 * Heatmapa jednej Komisji (Członek Zarządu swojej, superadmin dowolnej). Osoba oddelegowana do
 * oceniania jej nie dostaje, bo klauzula obiecuje uczestnikom, że nie zobaczy wyników. Tylko agregaty,
 * bez imion i bez Świeżątek, bo ich prostsze zadania zawyżałyby wynik. Brak porównań między Komisjami (SPEC): widok jest zawsze jednej Komisji.
 */
export async function getHeatmap(
  repo: Repository,
  email: string | null | undefined,
  committeeParam?: string,
): Promise<Heatmap> {
  const { actor, committee } = await resolveReviewScope(repo, email, committeeParam);
  await authorize(repo, email, { role: "roster", committee }, `heatmap:${committee}`);
  const data = await load(repo);
  const people = data.members.filter(
    (m) =>
      committeesOf(m.committee).includes(committee) &&
      isTrue(m.active) &&
      !isTrial(m.track) &&
      m.roles.toUpperCase().split(/[,;\s]+/).includes("UCZESTNIK"),
  );
  const perPerson = people.map((m) => {
    const e = m.email.toLowerCase();
    return { outcomes: outcomesFor(data, e), declared: latestDeclarations(data, e) };
  });

  const cells: HeatCell[] = data.competencies
    .filter((c) => c.committee.toUpperCase() === committee)
    .map((c) => {
      const measured = perPerson.map((p) => p.outcomes.get(c.id)).filter((o): o is CompetencyOutcome => !!o);
      const decl = perPerson
        .map((p) => p.declared.get(c.id))
        .filter((d): d is Row<"declarations"> => !!d && experienceScore(d.experience) !== null);
      const enoughM = measured.length >= MIN_GROUP_SIZE;
      const enoughD = decl.length >= MIN_GROUP_SIZE;
      return {
        competencyId: c.id,
        name: c.name,
        cluster: c.cluster,
        method: c.method,
        measured: {
          n: measured.length,
          level: enoughM ? round2(mean(measured.map((o) => o.average)) as number) : null,
        },
        declared: {
          n: decl.length,
          level: enoughD ? round2(mean(decl.map((d) => experienceScore(d.experience) as number)) as number) : null,
          wantToGrow: enoughD ? round2(decl.filter((d) => isTrue(d.wantsToGrow)).length / decl.length) : null,
        },
        blindSpotShare: enoughM
          ? round2(measured.filter((o) => o.gapKind === "BLIND_SPOT").length / measured.length)
          : null,
      };
    });

  return {
    committee,
    isSuperadmin: actor.isSuperadmin,
    participants: people.length,
    minGroupSize: MIN_GROUP_SIZE,
    cells,
  };
}
