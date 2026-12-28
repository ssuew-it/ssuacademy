import { SCENARIO_EVENT } from "./scenarios.ts";
import { z } from "zod";
import { authorize, writeLog, type Actor } from "../auth/authorize.ts";
import {
  EVENT_POINTS,
  computeStreak,
  totalPoints,
  type GameEvent,
  type Pose,
  type StreakResult,
} from "../domain/gamification.ts";
import { heartsAt, whenText, type HeartsState } from "../domain/hearts.ts";
import {
  buildCatalog,
  firstTryCount,
  lessonLocks,
  type Catalog,
  type Issue,
  type Lesson,
  type LessonLock,
  type ModuleDef,
} from "../domain/modules.ts";
import { dayKey } from "../domain/time.ts";
import type { Repository } from "../repo/repository.ts";
import { UserError } from "./participant.ts";

// Serwis modułów e-learningowych. Treść z arkusza, postęp ze zdarzeń LESSON_DONE.

/**
 * Czyta trzy zakładki modułów raz i składa katalog. Zakładek może jeszcze nie być
 * (wdrożenie przed ich utworzeniem): wtedy trafiają do `missingTabs`, a katalog jest pusty.
 */
export async function loadCatalogWithMissing(
  repo: Repository,
  opts: { includeInactive?: boolean } = {},
): Promise<{ catalog: Catalog; missingTabs: string[] }> {
  const missingTabs: string[] = [];
  const read = <T extends "modules" | "lessons" | "steps">(tab: T) =>
    repo.readAll(tab).catch((err) => {
      console.warn(`[learn] brak zakładki ${tab} albo błąd odczytu`, err);
      missingTabs.push(tab);
      return [];
    });
  const [modules, lessons, steps] = await Promise.all([read("modules"), read("lessons"), read("steps")]);
  return { catalog: buildCatalog(modules, lessons, steps, opts), missingTabs };
}

export async function loadCatalog(repo: Repository, opts: { includeInactive?: boolean } = {}): Promise<Catalog> {
  return (await loadCatalogWithMissing(repo, opts)).catalog;
}

function safeMeta(raw: string): Record<string, unknown> {
  try {
    const v = JSON.parse(raw || "{}");
    return typeof v === "object" && v ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export interface LearnerState {
  catalog: Catalog;
  doneLessonIds: Set<string>;
  /** Czasy pierwszych ukończeń lekcji (zdarzenia LESSON_DONE): z nich liczymy serduszka. */
  doneTimes: string[];
  myEvents: GameEvent[];
}

export async function loadLearnerState(
  repo: Repository,
  actor: Actor,
  opts: { includeInactive?: boolean } = {},
): Promise<LearnerState> {
  const [catalog, eventRows] = await Promise.all([loadCatalog(repo, opts), repo.readAll("events")]);
  const mine = eventRows.filter((e) => e.email.toLowerCase() === actor.email);
  const doneLessonIds = new Set<string>();
  const doneTimes: string[] = [];
  for (const e of mine) {
    if (e.type !== "LESSON_DONE") continue;
    const id = safeMeta(e.meta).lessonId;
    if (typeof id !== "string") continue;
    // Pierwsze ukończenie wygrywa: tylko ono zużywa serduszko.
    if (!doneLessonIds.has(id)) doneTimes.push(e.at);
    doneLessonIds.add(id);
  }
  const myEvents: GameEvent[] = mine
    .filter((e) => e.type !== SCENARIO_EVENT)
    .map((e) => ({ type: e.type, points: Number(e.points), at: e.at }));
  return { catalog, doneLessonIds, doneTimes, myEvents };
}

export interface LearnStats {
  points: number;
  streak: StreakResult;
  /** Ukończone lekcje wszystkich modułów, 0..1. */
  progress: number;
  consented: boolean;
  /** Serduszka: energia na nowe lekcje (powtórki są za darmo). */
  hearts: HeartsState;
}

function statsOf(state: LearnerState, now: Date): LearnStats {
  const all = state.catalog.modules.flatMap((m) => m.lessons);
  const done = all.filter((l) => state.doneLessonIds.has(l.id)).length;
  return {
    points: totalPoints(state.myEvents),
    streak: computeStreak(state.myEvents.map((e) => dayKey(e.at)), dayKey(now)),
    progress: all.length === 0 ? 0 : done / all.length,
    consented: true,
    hearts: heartsAt(state.doneTimes, now),
  };
}

/** Komunikat, gdy serduszka się skończyły, albo null. */
function restText(hearts: HeartsState, now: Date): string | null {
  if (hearts.hearts > 0 || !hearts.nextAt) return null;
  return `Nastukan odpoczywa. Serduszko wróci ${whenText(hearts.nextAt, now)}. Do tego czasu możesz powtarzać ukończone lekcje.`;
}

export interface ModuleCard {
  id: string;
  title: string;
  description: string;
  done: number;
  total: number;
  minutes: number;
  /** Tytuł lekcji, od której warto zacząć lub kontynuować. */
  nextTitle: string | null;
}

function cardOf(m: ModuleDef, done: Set<string>): ModuleCard {
  const finished = m.lessons.filter((l) => done.has(l.id)).length;
  return {
    id: m.id,
    title: m.title,
    description: m.description,
    done: finished,
    total: m.lessons.length,
    minutes: m.lessons.reduce((s, l) => s + l.minutes, 0),
    nextTitle: m.lessons.find((l) => !done.has(l.id))?.title ?? null,
  };
}

export async function getLearnHome(
  repo: Repository,
  email: string | null | undefined,
  now = new Date(),
): Promise<{ stats: LearnStats; modules: ModuleCard[]; isMember: boolean; isSuperadmin: boolean }> {
  const actor = await authorize(repo, email, { role: "learner" }, "learn");
  const state = await loadLearnerState(repo, actor);
  return {
    stats: statsOf(state, now),
    modules: state.catalog.modules.map((m) => cardOf(m, state.doneLessonIds)),
    isMember: actor.isParticipant,
    isSuperadmin: actor.isSuperadmin,
  };
}

export interface LessonRow {
  id: string;
  title: string;
  minutes: number;
  questions: number;
  lock: LessonLock;
}

export async function getModule(
  repo: Repository,
  email: string | null | undefined,
  moduleId: string,
  now = new Date(),
): Promise<{ stats: LearnStats; module: ModuleCard; lessons: LessonRow[]; resting: string | null }> {
  const actor = await authorize(repo, email, { role: "learner" }, `module:${moduleId}`);
  const state = await loadLearnerState(repo, actor);
  const mod = state.catalog.modules.find((m) => m.id === moduleId);
  if (!mod) throw new UserError("Nie znaleziono takiego modułu.");
  const locks = lessonLocks(mod.lessons.map((l) => l.id), state.doneLessonIds);
  const stats = statsOf(state, now);
  return {
    stats,
    resting: restText(stats.hearts, now),
    module: cardOf(mod, state.doneLessonIds),
    lessons: mod.lessons.map((l) => ({
      id: l.id,
      title: l.title,
      minutes: l.minutes,
      questions: l.questions,
      lock: locks.get(l.id) ?? "locked",
    })),
  };
}

export interface LessonView {
  stats: LearnStats;
  moduleId: string;
  moduleTitle: string;
  lesson: Lesson;
  /** Lekcja już kiedyś ukończona: powtórka bez punktów. */
  repeat: boolean;
  /** Podgląd superadmina lub Członka Zarządu: nic nie zapisujemy. */
  preview: boolean;
}

export async function getLesson(
  repo: Repository,
  email: string | null | undefined,
  lessonId: string,
  opts: { preview?: boolean } = {},
  now = new Date(),
): Promise<LessonView> {
  const actor = await authorize(repo, email, opts.preview ? { role: "content" } : { role: "learner" }, `lesson:${lessonId}`);
  // Podgląd obejmuje też szkice (nieaktywne moduły i lekcje).
  const state = await loadLearnerState(repo, actor, { includeInactive: !!opts.preview });
  const mod = state.catalog.modules.find((m) => m.lessons.some((l) => l.id === lessonId));
  const lesson = mod?.lessons.find((l) => l.id === lessonId);
  if (!mod || !lesson) throw new UserError("Nie znaleziono takiej lekcji.");
  if (!opts.preview) {
    const lock = lessonLocks(mod.lessons.map((l) => l.id), state.doneLessonIds).get(lessonId);
    if (lock === "locked") throw new UserError("Ta lekcja odblokuje się po poprzedniej.");
    // Nowa lekcja kosztuje serduszko, powtórka nie.
    const stats = statsOf(state, now);
    if (!state.doneLessonIds.has(lessonId) && stats.hearts.hearts === 0) {
      throw new UserError(restText(stats.hearts, now) ?? "Nastukan odpoczywa. Wróć za chwilę.");
    }
  }
  return {
    stats: statsOf(state, now),
    moduleId: mod.id,
    moduleTitle: mod.title,
    lesson,
    repeat: state.doneLessonIds.has(lessonId),
    preview: !!opts.preview,
  };
}

const completeSchema = z.object({
  lessonId: z.string().min(1).max(100),
  mistakes: z.number().int().min(0).max(200),
});
export type CompleteInput = z.input<typeof completeSchema>;

export interface CompleteResult {
  pointsEarned: number;
  repeat: boolean;
  moduleDone: boolean;
  nextLessonId: string | null;
  moduleId: string;
  guide: { pose: Pose; text: string };
  hearts: HeartsState;
  /** Gdy serduszka się skończyły: kiedy wrócą. */
  rest: string | null;
}

export async function completeLesson(
  repo: Repository,
  email: string | null | undefined,
  input: CompleteInput,
  now = new Date(),
): Promise<CompleteResult> {
  const actor = await authorize(repo, email, { role: "learner" }, `complete:${input.lessonId}`);
  const parsed = completeSchema.safeParse(input);
  if (!parsed.success) throw new UserError("Nie udało się zapisać lekcji. Spróbuj jeszcze raz.");
  const { lessonId, mistakes } = parsed.data;

  const state = await loadLearnerState(repo, actor);
  const mod = state.catalog.modules.find((m) => m.lessons.some((l) => l.id === lessonId));
  const lesson = mod?.lessons.find((l) => l.id === lessonId);
  if (!mod || !lesson) throw new UserError("Nie znaleziono takiej lekcji.");

  const ids = mod.lessons.map((l) => l.id);
  const lock = lessonLocks(ids, state.doneLessonIds).get(lessonId);
  if (lock === "locked") throw new UserError("Ta lekcja odblokuje się po poprzedniej.");

  const repeat = state.doneLessonIds.has(lessonId);
  let pointsEarned = 0;
  if (!repeat) {
    pointsEarned = EVENT_POINTS.LESSON_DONE;
    await repo.append("events", {
      id: crypto.randomUUID(),
      email: actor.email,
      type: "LESSON_DONE",
      points: String(pointsEarned),
      at: now.toISOString(),
      meta: JSON.stringify({
        lessonId,
        moduleId: mod.id,
        questions: lesson.questions,
        firstTry: firstTryCount(lesson.questions, mistakes),
      }),
    });
  }

  const doneAfter = new Set(state.doneLessonIds).add(lessonId);
  const moduleDone = ids.every((id) => doneAfter.has(id));
  const nextLessonId = ids.find((id) => !doneAfter.has(id)) ?? null;
  const perfect = lesson.questions > 0 && mistakes === 0;

  let guide: { pose: Pose; text: string };
  if (repeat) guide = { pose: "wspiera", text: "Powtórka robi mistrza. Punkty były już za pierwszym razem, ale wiedza zostaje." };
  else if (moduleDone) guide = { pose: "swietuje", text: "Cały moduł zaliczony! Ale z Ciebie kujon, i to w dobrym sensie." };
  else if (perfect) guide = { pose: "olsnienie", text: "Bez jednej pomyłki! Pierwszy raz, a jakby ktoś ćwiczył." };
  else guide = { pose: "wspiera", text: "Lekcja zaliczona. Pomyłki to część nauki, kolejna lekcja czeka." };

  const hearts = heartsAt(repeat ? state.doneTimes : [...state.doneTimes, now.toISOString()], now);
  return { pointsEarned, repeat, moduleDone, nextLessonId, moduleId: mod.id, guide, hearts, rest: restText(hearts, now) };
}

export async function getCatalogReport(
  repo: Repository,
  email: string | null | undefined,
): Promise<{ catalog: Catalog; issues: Issue[]; missingTabs: string[] }> {
  await authorize(repo, email, { role: "superadmin" }, "admin:modules");
  const { catalog, missingTabs } = await loadCatalogWithMissing(repo, { includeInactive: true });
  return { catalog, issues: catalog.issues, missingTabs };
}

const MODULE_TABS = ["modules", "lessons", "steps"] as const;

/** Tworzy brakujące zakładki modułów (tylko superadmin). Bezpieczne do powtarzania. */
export async function setupModuleTabs(
  repo: Repository,
  email: string | null | undefined,
): Promise<{ done: Record<string, string> }> {
  const actor = await authorize(repo, email, { role: "superadmin" }, "admin:setup-tabs");
  const done = (await repo.ensureTabs([...MODULE_TABS])) as Record<string, string>;
  await writeLog(repo, actor.email, "SETUP_MODULE_TABS", JSON.stringify(done));
  return { done };
}
