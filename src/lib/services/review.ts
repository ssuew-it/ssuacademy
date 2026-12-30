import { createHash } from "node:crypto";
import { z } from "zod";
import {
  COMMITTEES,
  authorize,
  decide,
  loadActor,
  type Actor,
  type Committee,
} from "../auth/authorize.ts";
import { byTrackAndOrder, isTrial } from "../domain/tracks.ts";
import type { Repository } from "../repo/repository.ts";
import type { Row } from "../repo/schema.ts";
import { UserError } from "./participant.ts";
import { materialSrc, toMaterial, type Material } from "../domain/materials.ts";
import { loadScenarios } from "./scenarios.ts";

// Ocenianie (SPEC sekcja 4 i 9). Zasady:
//  - reviewer widzi wyłącznie zgłoszenia swojej Komisji (superadmin: dowolnej),
//  - ocena jest ANONIMOWA: kolejka i widok oceny nie zawierają e-maila ani nazwiska,
//  - nazwiska odsłaniają się dopiero, gdy cała partia (quest) jest oceniona,
//  - nie można oceniać własnych zgłoszeń ani oceniać dwa razy,
//  - w Komisji może oceniać wiele osób. Oddelegowany uczestnik ocenia quest dopiero po
//    oddaniu własnego rozwiązania i nigdy nie widzi nazwisk (to koledzy z jego Komisji).

const isTrue = (v: string) => ["true", "tak", "1"].includes(v.trim().toLowerCase());

export function anonCode(submissionId: string): string {
  return submissionId.replace(/-/g, "").slice(0, 6).toUpperCase();
}

export interface Scope {
  actor: Actor;
  committee: Committee;
}

/** Ustala Komisję, w której osoba ocenia, i sprawdza uprawnienie przez authorize(). */
export async function resolveReviewScope(
  repo: Repository,
  email: string | null | undefined,
  committeeParam?: string,
): Promise<Scope> {
  if (!email) await authorize(repo, email, { role: "reviewer", committee: "PROMOCJA" }, "review");
  const actor = await loadActor(repo, email as string);
  const requested = COMMITTEES.find((c) => c === committeeParam?.toUpperCase());
  const committee: Committee = actor.isSuperadmin
    ? (requested ?? actor.reviewerOf[0] ?? "PROMOCJA")
    : (actor.reviewerOf[0] ?? requested ?? "PROMOCJA");
  await authorize(repo, email, { role: "reviewer", committee }, `review:${committee}`);
  return { actor, committee };
}

async function load(repo: Repository) {
  const [quests, submissions, ratings, rubrics, members, config] = await Promise.all([
    repo.readAll("quests"),
    repo.readAll("submissions"),
    repo.readAll("ratings"),
    repo.readAll("rubrics"),
    repo.readAll("members"),
    repo.readAll("config"),
  ]);
  return {
    quests,
    submissions,
    ratings,
    rubrics,
    members,
    semester: config[0]?.semester || "bieżący",
  };
}

function ratedIds(ratings: Row<"ratings">[]): Set<string> {
  return new Set(ratings.map((r) => r.submissionId));
}

/** Oddelegowany recenzent, który sam robi questy tej Komisji. */
const isDelegate = (actor: Actor) => actor.isParticipant && !actor.isLead && !actor.isSuperadmin;

/** Czy osoba musi najpierw oddać własne rozwiązanie, bo widok oceny pokazuje klucz. */
function mustSubmitFirst(actor: Actor, data: Awaited<ReturnType<typeof load>>, questId: string): boolean {
  return (
    isDelegate(actor) &&
    // Zadań Świeżątek nikt inny nie robi, więc klucz niczego mu nie zdradza.
    (isTrial(actor.member?.track) || !isTrial(data.quests.find((q) => q.id === questId)?.track)) &&
    !data.submissions.some(
      (s) => s.questId === questId && s.semester === data.semester && s.email.toLowerCase() === actor.email,
    )
  );
}

const SUBMIT_FIRST = "Najpierw oddaj własne rozwiązanie tego questa. Potem ocenisz prace innych.";

/**
 * Kolejność stała dla osoby, ale inna u każdej: dwie osoby oceniające naraz rzadko trafią
 * na to samo zgłoszenie. Nie zależy od czasu, więc nie zdradza autora.
 */
function personalOrder(actor: Actor): (a: { id: string }, b: { id: string }) => number {
  const key = (id: string) => createHash("sha256").update(`${actor.email}|${id}`).digest("hex");
  return (a, b) => key(a.id).localeCompare(key(b.id));
}

export interface AnonSubmission {
  id: string;
  code: string;
}

export interface QueueGroup {
  /** Zadanie Świeżątek: prostsze, więc oczekiwania są inne. */
  trial: boolean;
  questId: string;
  title: string;
  order: number;
  pending: AnonSubmission[];
  rated: number;
  batchComplete: boolean;
  /** Oddelegowany recenzent nie oddał jeszcze własnego rozwiązania. */
  locked: boolean;
}

export interface ReviewQueue {
  committee: Committee;
  isSuperadmin: boolean;
  /** Czy po ocenieniu partii ta osoba zobaczy nazwiska. */
  seesNames: boolean;
  /** Wyniki zbiorcze Komisji: Członek Zarządu i superadmin. */
  seesHeatmap: boolean;
  groups: QueueGroup[];
}

export async function getReviewQueue(
  repo: Repository,
  email: string | null | undefined,
  committeeParam?: string,
): Promise<ReviewQueue> {
  const { actor, committee } = await resolveReviewScope(repo, email, committeeParam);
  const data = await load(repo);
  const done = ratedIds(data.ratings);

  const quests = data.quests
    .filter((q) => q.committee.toUpperCase() === committee && isTrue(q.active))
    .sort(byTrackAndOrder);

  const groups: QueueGroup[] = quests.map((q) => {
    // Cudze zgłoszenia tego questa w bieżącym semestrze (własnych nie oceniamy).
    const subs = data.submissions.filter(
      (s) => s.questId === q.id && s.semester === data.semester && s.email.toLowerCase() !== actor.email,
    );
    const waiting = subs.filter((s) => !done.has(s.id));
    const locked = mustSubmitFirst(actor, data, q.id);
    const pending = locked
      ? []
      : waiting.sort(personalOrder(actor)).map((s) => ({ id: s.id, code: anonCode(s.id) }));
    return {
      questId: q.id,
      title: q.title,
      order: Number(q.order),
      trial: isTrial(q.track),
      pending,
      rated: subs.length - waiting.length,
      batchComplete: subs.length > 0 && waiting.length === 0,
      locked,
    };
  });

  return {
    committee,
    isSuperadmin: actor.isSuperadmin,
    seesNames: !isDelegate(actor),
    seesHeatmap: decide(actor, { role: "roster", committee }).ok,
    groups,
  };
}

export interface CriterionView {
  id: string;
  name: string;
  weight: number;
  levels: { level: number; description: string }[];
}

export interface ReviewSubmission {
  id: string;
  code: string;
  committee: Committee;
  /** Praca od Świeżątka. Mówi o grupie, nigdy o osobie. */
  trial: boolean;
  quest: { id: string; title: string; prompt: string; material: Material | null };
  /** Wylosowany wariant zadania z notatką dla oceniających; null, gdy quest nie ma puli. */
  scenario: { project: string; message: string; reviewNote: string; material: Material | null } | null;
  answer: { text?: string; link?: string; choice?: string };
  criteria: CriterionView[];
}

function parseAnswer(raw: string): ReviewSubmission["answer"] & { scenarioId?: string } {
  try {
    const v = JSON.parse(raw || "{}");
    return typeof v === "object" && v ? v : {};
  } catch {
    return {};
  }
}

/** Średnia ważona poziomów 1..3 z ocen jednego zgłoszenia; null, gdy brak ocen. */
export function weightedAverage(mine: Row<"ratings">[], criteria: CriterionView[]): number | null {
  const weights = new Map(criteria.map((c) => [c.id, c.weight]));
  const wsum = mine.reduce((a, r) => a + (weights.get(r.criterionId) ?? 1), 0);
  if (wsum <= 0) return null;
  const total = mine.reduce((a, r) => a + Number(r.level) * (weights.get(r.criterionId) ?? 1), 0);
  return total / wsum;
}

export function criteriaFor(rubrics: Row<"rubrics">[], questId: string): CriterionView[] {
  const byId = new Map<string, CriterionView>();
  for (const r of rubrics.filter((x) => x.questId === questId)) {
    const c = byId.get(r.criterionId) ?? {
      id: r.criterionId,
      name: r.criterion,
      weight: Number(r.weight) || 1,
      levels: [],
    };
    c.levels.push({ level: Number(r.level), description: r.levelDescription });
    byId.set(r.criterionId, c);
  }
  return [...byId.values()].map((c) => ({ ...c, levels: c.levels.sort((a, b) => a.level - b.level) }));
}

/** Znajduje zgłoszenie i jego quest, a uprawnienie sprawdza względem Komisji questa. */
async function locate(repo: Repository, email: string | null | undefined, submissionId: string) {
  const data = await load(repo);
  const submission = data.submissions.find((s) => s.id === submissionId);
  const quest = submission && data.quests.find((q) => q.id === submission.questId);
  if (!submission || !quest) {
    // Nie zdradzamy, czy zgłoszenie istnieje w innej Komisji: to samo sprawdzenie uprawnień.
    await authorize(repo, email, { role: "reviewer", committee: "PROMOCJA" }, `review:missing:${submissionId}`);
    throw new UserError("Nie znaleziono takiego zgłoszenia.");
  }
  const committee = quest.committee.toUpperCase() as Committee;
  const actor = await authorize(repo, email, { role: "reviewer", committee }, `review:${submissionId}`);
  return { data, submission, quest, committee, actor };
}

export async function getSubmissionForReview(
  repo: Repository,
  email: string | null | undefined,
  submissionId: string,
): Promise<ReviewSubmission> {
  const { data, submission, quest, committee, actor } = await locate(repo, email, submissionId);
  if (submission.email.toLowerCase() === actor.email) {
    throw new UserError("Własnych zgłoszeń nie oceniasz. Zrobi to ktoś inny.");
  }
  if (mustSubmitFirst(actor, data, quest.id)) throw new UserError(SUBMIT_FIRST);
  if (ratedIds(data.ratings).has(submission.id)) {
    throw new UserError("To zgłoszenie jest już ocenione.");
  }
  const { scenarioId, ...answer } = parseAnswer(submission.answer);
  const scenario = scenarioId ? (await loadScenarios(repo)).find((s) => s.id === scenarioId) : undefined;
  return {
    id: submission.id,
    code: anonCode(submission.id),
    committee,
    trial: isTrial(quest.track),
    quest: {
      id: quest.id,
      title: quest.title,
      prompt: quest.prompt,
      material: toMaterial(quest.material, quest.materialAlt, materialSrc("quest", quest.id)),
    },
    // Celowo bez e-maila, nazwiska i czasu oddania.
    answer,
    scenario: scenario
      ? {
          project: scenario.project,
          message: scenario.message,
          reviewNote: scenario.reviewNote,
          material: toMaterial(scenario.material, scenario.materialAlt, materialSrc("scenario", scenario.id)),
        }
      : null,
    criteria: criteriaFor(data.rubrics, quest.id),
  };
}

const ratingsSchema = z.object({
  submissionId: z.string().min(1),
  ratings: z
    .array(
      z.object({
        criterionId: z.string().min(1),
        level: z.number().int().min(1).max(3),
        comment: z.string().trim().max(1000).optional(),
      }),
    )
    .min(1),
});
export type RatingsInput = z.input<typeof ratingsSchema>;

export async function saveRatings(
  repo: Repository,
  email: string | null | undefined,
  input: RatingsInput,
  now = new Date(),
): Promise<{ nextSubmissionId: string | null }> {
  const parsed = ratingsSchema.safeParse(input);
  if (!parsed.success) throw new UserError("Ocena jest niepełna. Wybierz poziom przy każdym kryterium.");
  const { submissionId, ratings } = parsed.data;

  const { data, submission, quest, committee, actor } = await locate(repo, email, submissionId);
  if (submission.email.toLowerCase() === actor.email) throw new UserError("Własnych zgłoszeń nie oceniasz.");
  if (mustSubmitFirst(actor, data, quest.id)) throw new UserError(SUBMIT_FIRST);
  if (ratedIds(data.ratings).has(submission.id)) throw new UserError("To zgłoszenie jest już ocenione.");

  const criteria = criteriaFor(data.rubrics, quest.id);
  if (criteria.length === 0) throw new UserError("Ten quest nie ma jeszcze rubryki. Uzupełnij ją przed ocenianiem.");
  const given = new Map(ratings.map((r) => [r.criterionId, r]));
  const unknown = ratings.some((r) => !criteria.some((c) => c.id === r.criterionId));
  if (unknown || criteria.some((c) => !given.has(c.id))) {
    throw new UserError("Oceń wszystkie kryteria, każde dokładnie raz.");
  }

  const at = now.toISOString();
  // Jeden zapis: ocena urwana w połowie zostałaby na zawsze niepełna, bo drugi raz ocenić się nie da.
  await repo.append("ratings", criteria.map((c) => {
    const r = given.get(c.id)!;
    return {
      submissionId: submission.id,
      reviewerEmail: actor.email,
      criterionId: c.id,
      level: String(r.level),
      comment: r.comment ?? "",
      ratedAt: at,
    };
  }));

  // Następne do oceny w tej Komisji (najpierw ten sam quest).
  const done = new Set([...ratedIds(data.ratings), submission.id]);
  const byPerson = personalOrder(actor);
  const pool = data.submissions
    .filter((s) => s.semester === data.semester && s.email.toLowerCase() !== actor.email && !done.has(s.id))
    .map((s) => ({ s, q: data.quests.find((q) => q.id === s.questId) }))
    .filter((x) => x.q && x.q.committee.toUpperCase() === committee && !mustSubmitFirst(actor, data, x.q.id))
    .sort((a, b) => Number(a.q!.id !== quest.id) - Number(b.q!.id !== quest.id) || byPerson(a.s, b.s));
  return { nextSubmissionId: pool[0]?.s.id ?? null };
}

export interface RevealedRow {
  questId: string;
  questTitle: string;
  code: string;
  fullName: string;
  track: string;
  average: number; // średnia ważona poziomów kryteriów, 1..3
}

/**
 * Odsłonięcie autorów: tylko dla questów, w których WSZYSTKIE cudze zgłoszenia są
 * ocenione. W partii niekompletnej nazwiska pozostają ukryte. Oddelegowany uczestnik
 * nie dostaje ich wcale, bo oceniał kolegów ze swojej Komisji.
 */
export async function getRevealed(
  repo: Repository,
  email: string | null | undefined,
  committeeParam?: string,
): Promise<RevealedRow[]> {
  const { actor, committee } = await resolveReviewScope(repo, email, committeeParam);
  if (isDelegate(actor)) return [];
  const data = await load(repo);
  const done = ratedIds(data.ratings);
  const out: RevealedRow[] = [];

  const quests = data.quests
    .filter((q) => q.committee.toUpperCase() === committee && isTrue(q.active))
    .sort(byTrackAndOrder);

  for (const q of quests) {
    const subs = data.submissions.filter(
      (s) => s.questId === q.id && s.semester === data.semester && s.email.toLowerCase() !== actor.email,
    );
    if (subs.length === 0 || subs.some((s) => !done.has(s.id))) continue;
    const criteria = criteriaFor(data.rubrics, q.id);
    const weights = new Map(criteria.map((c) => [c.id, c.weight]));

    for (const s of subs) {
      const mine = data.ratings.filter((r) => r.submissionId === s.id);
      const wsum = mine.reduce((a, r) => a + (weights.get(r.criterionId) ?? 1), 0);
      const total = mine.reduce((a, r) => a + Number(r.level) * (weights.get(r.criterionId) ?? 1), 0);
      const member = data.members.find((m) => m.email.toLowerCase() === s.email.toLowerCase());
      out.push({
        questId: q.id,
        questTitle: q.title,
        code: anonCode(s.id),
        fullName: member?.fullName || s.email,
        track: member?.track ?? "",
        average: wsum > 0 ? Math.round((total / wsum) * 100) / 100 : 0,
      });
    }
  }
  return out;
}
