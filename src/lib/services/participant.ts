import { z } from "zod";
import { authorize, type Actor } from "../auth/authorize.ts";
import {
  EVENT_POINTS,
  computeStreak,
  guideLine,
  progressRatio,
  questLocks,
  totalPoints,
  type GameEvent,
  type Pose,
  type QuestLock,
  type StreakResult,
} from "../domain/gamification.ts";
import { dayKey, deadlineLine } from "../domain/time.ts";
import { openingLine, questsForTrack, scheduleFor } from "../domain/tracks.ts";
import type { Repository } from "../repo/repository.ts";
import type { Row } from "../repo/schema.ts";
import { materialSrc, toMaterial, type Material } from "../domain/materials.ts";
import { SCENARIO_EVENT, assignedScenario, ensureScenario, loadScenarios } from "./scenarios.ts";

/** Błąd, którego komunikat wolno pokazać użytkownikowi. */
export class UserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserError";
  }
}

export type AnswerPart = "TEKST" | "LINK" | "WYBÓR";

export interface QuestView {
  id: string;
  order: number;
  title: string;
  prompt: string;
  parts: AnswerPart[];
  options: string[];
  minutes: number;
  gradingMode: string;
  lock: QuestLock;
  /** Czy reviewer już ocenił to zgłoszenie. Treść oceny uczestnik zobaczy w karcie rozwoju (Faza 4). */
  reviewed: boolean;
  committee: string;
  /** Wylosowana wiadomość do zadania. Tylko w widoku otwartego questa, bez notatki dla oceniających. */
  scenario?: string;
  /** Zasady jeszcze niezaakceptowane: wariant nie jest wylosowany, a odpowiedzi nie da się oddać. */
  needsConsent?: boolean;
  /** Zdjęcie, film albo link przy poleceniu; null, gdy miejsce jest puste. */
  material: Material | null;
  scenarioMaterial?: Material | null;
}

export interface CommitteeTab {
  id: string;
  submitted: number;
  total: number;
}

export interface Dashboard {
  fullName: string;
  committee: string;
  /** Wszystkie Komisje osoby, od głównej, z postępem w każdej. */
  committees: CommitteeTab[];
  semester: string;
  /** Gotowe zdanie o terminie; null, gdy termin nie jest ustawiony. */
  deadline: string | null;
  /** Kiedy ruszają questy tej osoby; null, gdy już trwają. Dotyczy Świeżątek. */
  opening: string | null;
  clauseVersion: string;
  consented: boolean;
  /** Była już zgoda na którąś wersję klauzuli, więc nie pokazujemy wprowadzenia od nowa. */
  returning: boolean;
  quests: QuestView[];
  submitted: number;
  points: number;
  streak: StreakResult;
  /** Dni z aktywnością (YYYY-MM-DD), do kalendarza serii. */
  activityDays: string[];
  progress: number;
  guide: { pose: Pose; text: string };
  estimatedMinutes: number;
  /** Wszystkie questy oddane, a ankieta jeszcze niewypełniona. */
  surveyOpen: boolean;
}

const isTrue = (v: string) => ["true", "tak", "1"].includes(v.trim().toLowerCase());

function parseParts(raw: string): AnswerPart[] {
  const allowed: AnswerPart[] = ["TEKST", "LINK", "WYBÓR"];
  return raw
    .split(",")
    .map((p) => p.trim().toUpperCase())
    .filter((p): p is AnswerPart => (allowed as string[]).includes(p));
}

export function currentConfig(config: Row<"config">[]) {
  const row = config[0];
  return {
    semester: row?.semester || "bieżący",
    clauseVersion: row?.clauseVersion || "v1",
  };
}

/** Komisja z adresu, jeśli osoba w niej jest; w przeciwnym razie główna. */
export function pickCommittee(actor: Actor, requested?: string): string {
  const wanted = requested?.trim().toUpperCase();
  return actor.committees.find((c) => c === wanted) ?? actor.committees[0] ?? "";
}

/** `questId` wybiera Komisję, do której należy quest (o ile osoba w niej jest). */
export async function loadParticipantContext(
  repo: Repository,
  actor: Actor,
  pick: { committee?: string; questId?: string; now?: Date } = {},
) {
  const [questRows, submissionRows, eventRows, config, ratingRows] = await Promise.all([
    repo.readAll("quests"),
    repo.readAll("submissions"),
    repo.readAll("events"),
    repo.readAll("config"),
    repo.readAll("ratings"),
  ]);
  const ratedSubmissionIds = new Set(ratingRows.map((r) => r.submissionId));
  const { semester, clauseVersion } = currentConfig(config);
  const track = actor.member?.track;
  const schedule = scheduleFor(config[0], track, dayKey(pick.now ?? new Date()));
  const available = schedule.open ? questsForTrack(questRows, track) : [];
  const ofQuest = pick.questId ? questRows.find((q) => q.id === pick.questId)?.committee : undefined;
  const committee = pickCommittee(actor, ofQuest ?? pick.committee);

  const questsOf = (c: string) =>
    available
      .filter((q) => q.committee.trim().toUpperCase() === c && isTrue(q.active))
      .sort((a, b) => Number(a.order) - Number(b.order));
  const quests = questsOf(committee);

  // Dedup: przy append-only wygrywa najwcześniejsze zgłoszenie danego questa.
  const mySubmissions = new Map<string, Row<"submissions">>();
  for (const s of submissionRows) {
    if (s.email.toLowerCase() === actor.email && s.semester === semester && !mySubmissions.has(s.questId)) {
      mySubmissions.set(s.questId, s);
    }
  }
  const myEvents: GameEvent[] = eventRows
    // Losowanie scenariusza to nie aktywność: nie liczy się do serii.
    .filter((e) => e.email.toLowerCase() === actor.email && e.type !== SCENARIO_EVENT)
    .map((e) => ({ type: e.type, points: Number(e.points), at: e.at }));

  const consented = eventRows.some(
    (e) =>
      e.email.toLowerCase() === actor.email &&
      e.type === "CONSENT" &&
      safeMeta(e.meta).clause === clauseVersion,
  );

  const surveyDone = eventRows.some((e) => {
    if (e.email.toLowerCase() !== actor.email || e.type !== "SURVEY") return false;
    const meta = safeMeta(e.meta);
    // Starsze wpisy nie mają Komisji: dotyczą głównej.
    return meta.semester === semester && (meta.committee ?? actor.committees[0] ?? "") === committee;
  });

  const committees: CommitteeTab[] = actor.committees.map((id) => {
    const own = questsOf(id);
    return { id, total: own.length, submitted: own.filter((q) => mySubmissions.has(q.id)).length };
  });
  return { committee, committees, quests, mySubmissions, myEvents, consented, surveyDone, semester, clauseVersion, schedule, ratedSubmissionIds, eventRows };
}

function safeMeta(raw: string): Record<string, unknown> {
  try {
    const v = JSON.parse(raw || "{}");
    return typeof v === "object" && v ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function toView(q: Row<"quests">, lock: QuestLock, reviewed = false): QuestView {
  return {
    reviewed,
    id: q.id,
    committee: q.committee.trim().toUpperCase(),
    order: Number(q.order),
    title: q.title,
    prompt: q.prompt,
    material: toMaterial(q.material, q.materialAlt, materialSrc("quest", q.id)),
    parts: parseParts(q.answerType),
    options: q.options ? q.options.split("|").map((o) => o.trim()).filter(Boolean) : [],
    minutes: Number(q.minutes) || 0,
    gradingMode: q.gradingMode,
    lock,
  };
}

export async function getDashboard(
  repo: Repository,
  email: string | null | undefined,
  now = new Date(),
  committee?: string,
): Promise<Dashboard> {
  const actor = await authorize(repo, email, { role: "participant" }, "dashboard");
  const ctx = await loadParticipantContext(repo, actor, { committee, now });
  const opening = openingLine(ctx.schedule);

  const locks = questLocks({
    orderedQuestIds: ctx.quests.map((q) => q.id),
    submittedIds: new Set(ctx.mySubmissions.keys()),
  });
  const quests = ctx.quests.map((q) => {
    const sub = ctx.mySubmissions.get(q.id);
    return toView(q, locks.get(q.id) ?? { state: "open" }, !!sub && ctx.ratedSubmissionIds.has(sub.id));
  });

  const activityDays = ctx.myEvents.map((e) => dayKey(e.at));
  const streak = computeStreak(activityDays, dayKey(now));
  const submitted = quests.filter((q) => q.lock.state === "done").length;

  return {
    fullName: actor.member?.fullName || actor.email,
    committee: ctx.committee,
    committees: ctx.committees,
    semester: ctx.semester,
    deadline: opening ? null : deadlineLine(ctx.schedule.deadline, dayKey(now)),
    opening,
    clauseVersion: ctx.clauseVersion,
    consented: ctx.consented,
    returning: ctx.myEvents.some((e) => e.type === "CONSENT"),
    quests,
    submitted,
    points: totalPoints(ctx.myEvents),
    streak,
    activityDays,
    progress: progressRatio({ consented: ctx.consented, submitted, total: quests.length }),
    guide: guideLine({
      consented: ctx.consented,
      submitted,
      total: quests.length,
      streak,
      waiting: opening !== null,
    }),
    estimatedMinutes: quests.reduce((sum, q) => sum + q.minutes, 0),
    surveyOpen: ctx.consented && quests.length > 0 && submitted === quests.length && !ctx.surveyDone,
  };
}

export interface ShellStats {
  points: number;
  streak: StreakResult;
  progress: number;
  consented: boolean;
  committee?: string;
  committees?: CommitteeTab[];
  activityDays?: string[];
  /** Tylko na ekranach modułów: serduszka są energią na nowe lekcje. */
  hearts?: { hearts: number; max: number };
}

export function shellStatsOf(d: Dashboard): ShellStats {
  return {
    points: d.points,
    streak: d.streak,
    // progressRatio liczy zgodę jako krok, więc bez questów po zgodzie dałoby 100%.
    progress: d.quests.length === 0 ? 0 : d.progress,
    consented: d.consented,
    committee: d.committee,
    committees: d.committees,
    activityDays: d.activityDays,
  };
}

export async function getShellStats(
  repo: Repository,
  email: string | null | undefined,
  now = new Date(),
  committee?: string,
): Promise<ShellStats> {
  return shellStatsOf(await getDashboard(repo, email, now, committee));
}

export async function acceptConsent(
  repo: Repository,
  email: string | null | undefined,
  now = new Date(),
): Promise<void> {
  const actor = await authorize(repo, email, { role: "participant" }, "consent");
  const ctx = await loadParticipantContext(repo, actor);
  if (ctx.consented) return; // idempotentne, bez podwójnych punktów
  await repo.append("events", {
    id: crypto.randomUUID(),
    email: actor.email,
    type: "CONSENT",
    points: String(EVENT_POINTS.CONSENT),
    at: now.toISOString(),
    meta: JSON.stringify({ clause: ctx.clauseVersion }),
  });
}

export async function getQuest(
  repo: Repository,
  email: string | null | undefined,
  questId: string,
  now = new Date(),
): Promise<QuestView> {
  const questCommittee = (await repo.readAll("quests")).find((q) => q.id === questId)?.committee;
  const dash = await getDashboard(repo, email, now, questCommittee);
  const quest = dash.quests.find((q) => q.id === questId);
  if (!quest) {
    // Inna Komisja albo nieistniejący quest: nie zdradzamy różnicy.
    throw new UserError("Nie znaleziono takiego questa.");
  }
  if (!dash.consented) return { ...quest, needsConsent: true };
  if (quest.lock.state !== "open") return quest;
  const who = { email: email!.trim().toLowerCase(), questId, semester: dash.semester };
  const scenario = await ensureScenario(repo, who, now);
  if (!scenario) return quest;
  const scenarioMaterial = toMaterial(scenario.material, scenario.materialAlt, materialSrc("scenario", scenario.id));
  return { ...quest, scenario: scenario.message, scenarioMaterial };
}

const submitSchema = z.object({
  questId: z.string().min(1),
  confidence: z.number().int().min(1).max(5),
  text: z.string().trim().max(5000).optional(),
  link: z.string().trim().max(2000).optional(),
  choice: z.string().trim().max(200).optional(),
});
export type SubmitInput = z.input<typeof submitSchema>;

export interface SubmitResult {
  pointsEarned: number;
  submissionId: string;
  guide: { pose: Pose; text: string };
  /** Do podsumowania po oddaniu. */
  streakDays: number;
  submitted: number;
  total: number;
}

export async function submitQuest(
  repo: Repository,
  email: string | null | undefined,
  input: SubmitInput,
  now = new Date(),
): Promise<SubmitResult> {
  const actor = await authorize(repo, email, { role: "participant" }, `submit:${input.questId}`);
  const parsed = submitSchema.safeParse(input);
  if (!parsed.success) throw new UserError("Ta odpowiedź jest niepełna. Sprawdź pola i spróbuj jeszcze raz.");
  const data = parsed.data;

  const ctx = await loadParticipantContext(repo, actor, { questId: data.questId, now });
  if (!ctx.consented) throw new UserError("Najpierw przeczytaj na ekranie startowym, co robimy z Twoimi danymi, i potwierdź to.");

  const quest = ctx.quests.find((q) => q.id === data.questId);
  if (!quest) throw new UserError("Nie znaleziono takiego questa.");

  const lock = questLocks({
    orderedQuestIds: ctx.quests.map((q) => q.id),
    submittedIds: new Set(ctx.mySubmissions.keys()),
  }).get(quest.id);
  if (lock?.state === "done") throw new UserError("Ten quest jest już oddany.");
  if (lock?.state !== "open") throw new UserError("Ten quest odblokuje się po poprzednim.");

  const view = toView(quest, lock);
  const answer: Record<string, string> = {};
  for (const part of view.parts) {
    if (part === "TEKST") {
      if (!data.text || data.text.length < 10) throw new UserError("Napisz trochę więcej, przynajmniej kilka słów.");
      answer.text = data.text;
    }
    if (part === "LINK") {
      if (!data.link || !/^https?:\/\/\S+$/i.test(data.link)) throw new UserError("Wklej poprawny link zaczynający się od https://");
      answer.link = data.link;
    }
    if (part === "WYBÓR") {
      if (!data.choice || !view.options.includes(data.choice)) throw new UserError("Wybierz jedną z opcji.");
      answer.choice = data.choice;
    }
  }

  const who = { email: actor.email, questId: quest.id, semester: ctx.semester };
  const scenario = assignedScenario(await loadScenarios(repo), ctx.eventRows, who);
  if (scenario) answer.scenarioId = scenario.id;

  const submissionId = crypto.randomUUID();
  const at = now.toISOString();
  await repo.append("submissions", {
    id: submissionId,
    email: actor.email,
    questId: quest.id,
    semester: ctx.semester,
    confidenceBefore: String(data.confidence),
    answer: JSON.stringify(answer),
    selfRatingAfter: "",
    status: quest.gradingMode.toUpperCase() === "RUBRYKA" ? "AWAITING_REVIEW" : "SUBMITTED",
    submittedAt: at,
  });
  const pointsEarned = EVENT_POINTS.CONFIDENCE + EVENT_POINTS.SUBMIT;
  await repo.append("events", [
    {
      id: crypto.randomUUID(),
      email: actor.email,
      type: "CONFIDENCE",
      points: String(EVENT_POINTS.CONFIDENCE),
      at,
      meta: JSON.stringify({ questId: quest.id }),
    },
    {
      id: crypto.randomUUID(),
      email: actor.email,
      type: "SUBMIT",
      points: String(EVENT_POINTS.SUBMIT),
      at,
      meta: JSON.stringify({ questId: quest.id, submissionId }),
    },
  ]);

  const dash = await getDashboard(repo, email, now, ctx.committee);
  return {
    pointsEarned,
    submissionId,
    guide: dash.guide,
    streakDays: dash.streak.alive ? dash.streak.current : 0,
    submitted: dash.submitted,
    total: dash.quests.length,
  };
}
