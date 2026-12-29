import { materialSlot, materialSrc, type MaterialSlot } from "../domain/materials.ts";
import { z } from "zod";
import { COMMITTEES, authorize, normalizeEmail, type Actor, type Committee } from "../auth/authorize.ts";
import { committeeName } from "../content/committees.ts";
import { byTrackAndOrder, isTrial } from "../domain/tracks.ts";
import type { Repository } from "../repo/repository.ts";
import type { Row } from "../repo/schema.ts";
import { loadCatalog } from "./learn.ts";
import { UserError } from "./participant.ts";
import { criteriaFor, type CriterionView } from "./review.ts";
import { loadScenarios } from "./scenarios.ts";

// Sprawdzanie treści przez Członków Zarządu, zanim zobaczą je uczestnicy.
// Reviewer widzi questy swojej Komisji (także wyłączone) i wszystkie moduły nauki.

export const VERDICTS = ["OK", "DO_POPRAWY"] as const;
export type Verdict = (typeof VERDICTS)[number];

const isTrue = (v: string) => ["true", "tak", "1", "yes"].includes(v.trim().toLowerCase());
const splitIds = (v: string) => v.split(/[,;]+/).map((s) => s.trim()).filter(Boolean);

export interface NoteView {
  id: string;
  author: string;
  at: string;
  verdict: Verdict;
  text: string;
}

export interface ReviewState {
  /** null, gdy nikt jeszcze nie sprawdził. Jedno „do poprawy” wygrywa z zatwierdzeniami innych osób. */
  verdict: Verdict | null;
  notes: NoteView[];
}

export interface QuestContent {
  /** Zadanie tylko dla Świeżątek. */
  trial: boolean;
  id: string;
  title: string;
  prompt: string;
  material: MaterialSlot;
  minutes: number;
  answerType: string;
  options: string[];
  active: boolean;
  competencies: string[];
  criteria: CriterionView[];
  scenarios: { id: string; project: string; message: string; reviewNote: string; active: boolean; material: MaterialSlot }[];
  review: ReviewState;
}

export interface LessonContent {
  id: string;
  title: string;
  minutes: number;
  active: boolean;
  review: ReviewState;
}

export interface ContentReview {
  committee: Committee;
  isSuperadmin: boolean;
  questions: string[];
  competencies: { id: string; name: string; measured: boolean }[];
  competenciesReview: ReviewState;
  quests: QuestContent[];
  modules: { id: string; title: string; description: string; lessons: LessonContent[] }[];
  /** Questy i lista kompetencji Komisji. Moduły są wspólne, więc się tu nie liczą. */
  progress: { approved: number; toFix: number; total: number };
  /** Tylko dla superadmina: otwarte uwagi ze wszystkich Komisji i modułów. */
  allToFix: { target: string; label: string; author: string; text: string }[];
}

type NoteRow = Row<"contentNotes">;

/** Zakładka powstaje przy pierwszym zapisie, więc jej brak oznacza po prostu brak uwag. */
async function loadNotes(repo: Repository): Promise<NoteRow[]> {
  try {
    return await repo.readAll("contentNotes");
  } catch (err) {
    if (!/unable to parse range/i.test(err instanceof Error ? err.message : String(err))) throw err;
    return [];
  }
}

const isVerdict = (v: string): v is Verdict => (VERDICTS as readonly string[]).includes(v);

/** Ostatnia decyzja każdej osoby dla jednej pozycji. */
function currentVerdicts(rows: NoteRow[]): NoteRow[] {
  const last = new Map<string, NoteRow>();
  for (const r of rows) last.set(normalizeEmail(r.email), r);
  return [...last.values()];
}

function noteIndex(rows: NoteRow[], members: Row<"members">[]) {
  const names = new Map(members.map((m) => [normalizeEmail(m.email), m.fullName]));
  const author = (email: string) => names.get(normalizeEmail(email)) || email;
  const byTarget = new Map<string, NoteRow[]>();
  for (const r of rows.filter((x) => isVerdict(x.verdict)).sort((a, b) => a.at.localeCompare(b.at))) {
    byTarget.set(r.target, [...(byTarget.get(r.target) ?? []), r]);
  }
  const stateOf = (target: string): ReviewState => {
    const mine = byTarget.get(target) ?? [];
    const current = currentVerdicts(mine);
    return {
      verdict: current.some((r) => r.verdict === "DO_POPRAWY") ? "DO_POPRAWY" : current.length ? "OK" : null,
      notes: mine
        .map((r) => ({ id: r.id, author: author(r.email), at: r.at, verdict: r.verdict as Verdict, text: r.text }))
        .reverse(),
    };
  };
  return { byTarget, author, stateOf };
}

async function resolveScope(
  repo: Repository,
  email: string | null | undefined,
  committeeParam?: string,
): Promise<{ actor: Actor; committee: Committee }> {
  const actor = await authorize(repo, email, { role: "content" }, "content");
  const requested = COMMITTEES.find((c) => c === committeeParam?.toUpperCase());
  const own = actor.reviewerOf[0];
  const committee = (actor.isSuperadmin ? (requested ?? own) : own) ?? "PROMOCJA";
  await authorize(repo, email, { role: "content", committee }, `content:${committee}`);
  return { actor, committee };
}

export async function getContentReview(
  repo: Repository,
  email: string | null | undefined,
  committeeParam?: string,
): Promise<ContentReview> {
  const { actor, committee } = await resolveScope(repo, email, committeeParam);
  const [quests, scenarios, rubrics, competencies, members, noteRows, catalog] = await Promise.all([
    repo.readAll("quests"),
    loadScenarios(repo),
    repo.readAll("rubrics"),
    repo.readAll("competencies"),
    repo.readAll("members"),
    loadNotes(repo),
    loadCatalog(repo, { includeInactive: true }),
  ]);
  const notes = noteIndex(noteRows, members);
  const names = new Map(competencies.map((c) => [c.id, c.name]));

  const mine: QuestContent[] = quests
    .filter((q) => q.committee.trim().toUpperCase() === committee)
    .sort(byTrackAndOrder)
    .map((q) => ({
      id: q.id,
      trial: isTrial(q.track),
      title: q.title,
      prompt: q.prompt,
      material: materialSlot(q.material, q.materialAlt, materialSrc("quest", q.id)),
      minutes: Number(q.minutes) || 0,
      answerType: q.answerType,
      options: q.options.split("|").map((o) => o.trim()).filter(Boolean),
      active: isTrue(q.active),
      // Nieznane id zostaje widoczne, żeby literówka w arkuszu rzucała się w oczy.
      competencies: splitIds(q.competencyIds).map((id) => names.get(id) ?? id),
      criteria: criteriaFor(rubrics, q.id),
      scenarios: scenarios
        .filter((s) => s.questId === q.id)
        .map((s) => ({
          id: s.id,
          project: s.project,
          message: s.message,
          reviewNote: s.reviewNote,
          active: isTrue(s.active),
          material: materialSlot(s.material, s.materialAlt, materialSrc("scenario", s.id)),
        })),
      review: notes.stateOf(`quest:${q.id}`),
    }));

  const measured = new Set(
    quests.filter((q) => q.committee.trim().toUpperCase() === committee).flatMap((q) => splitIds(q.competencyIds)),
  );
  const competenciesReview = notes.stateOf(`competencies:${committee}`);
  const states = [competenciesReview, ...mine.map((q) => q.review)];

  return {
    committee,
    isSuperadmin: actor.isSuperadmin,
    questions: noteRows.filter((r) => r.verdict === "PYTANIE" && r.target === `committee:${committee}`).map((r) => r.text),
    competencies: competencies
      .filter((c) => c.committee.trim().toUpperCase() === committee)
      .map((c) => ({ id: c.id, name: c.name, measured: measured.has(c.id) })),
    competenciesReview,
    quests: mine,
    modules: catalog.modules.map((m) => ({
      id: m.id,
      title: m.title,
      description: m.description,
      lessons: m.lessons.map((l) => ({
        id: l.id,
        title: l.title,
        minutes: l.minutes,
        active: m.active && l.active,
        review: notes.stateOf(`lesson:${l.id}`),
      })),
    })),
    progress: {
      approved: states.filter((s) => s.verdict === "OK").length,
      toFix: states.filter((s) => s.verdict === "DO_POPRAWY").length,
      total: states.length,
    },
    allToFix: actor.isSuperadmin ? openIssues() : [],
  };

  function openIssues(): ContentReview["allToFix"] {
    const lessons = new Map(catalog.modules.flatMap((m) => m.lessons.map((l) => [l.id, `${m.title} · ${l.title}`])));
    const labelOf = (target: string): string => {
      const [kind, id] = [target.slice(0, target.indexOf(":")), target.slice(target.indexOf(":") + 1)];
      if (kind === "competencies") return `${committeeName(id)} · Lista kompetencji`;
      if (kind === "lesson") return lessons.get(id) ?? target;
      const quest = quests.find((q) => q.id === id);
      return quest ? `${committeeName(quest.committee.trim().toUpperCase())} · ${quest.title}` : target;
    };
    return [...notes.byTarget].flatMap(([target, rows]) =>
      currentVerdicts(rows)
        .filter((r) => r.verdict === "DO_POPRAWY")
        .map((r) => ({ target, label: labelOf(target), author: notes.author(r.email), text: r.text })),
    );
  }
}

const noteSchema = z.object({
  target: z.string().regex(/^(quest|lesson|competencies):.{1,100}$/),
  verdict: z.enum(VERDICTS),
  text: z.string().trim().max(3000).optional(),
});
export type ContentNoteInput = z.input<typeof noteSchema>;

export async function saveContentNote(
  repo: Repository,
  email: string | null | undefined,
  input: ContentNoteInput,
  now = new Date(),
): Promise<void> {
  const actor = await authorize(repo, email, { role: "content" }, "content:note");
  const parsed = noteSchema.safeParse(input);
  if (!parsed.success) throw new UserError("Nie udało się zapisać uwagi. Może mieć najwyżej 3000 znaków.");
  const { target, verdict, text = "" } = parsed.data;
  if (verdict === "DO_POPRAWY" && !text) throw new UserError("Napisz, co poprawić.");

  const id = target.slice(target.indexOf(":") + 1);
  if (target.startsWith("lesson:")) {
    const catalog = await loadCatalog(repo, { includeInactive: true });
    if (!catalog.modules.some((m) => m.lessons.some((l) => l.id === id))) throw new UserError("Nie znaleziono takiej lekcji.");
  } else {
    const raw = target.startsWith("quest:") ? (await repo.readAll("quests")).find((q) => q.id === id)?.committee : id;
    const committee = COMMITTEES.find((c) => c === raw?.trim().toUpperCase());
    if (!committee) throw new UserError("Nie znaleziono takiej pozycji.");
    await authorize(repo, email, { role: "content", committee }, `content:${target}`);
  }

  await repo.ensureTabs(["contentNotes"]);
  await repo.append("contentNotes", {
    id: crypto.randomUUID(),
    at: now.toISOString(),
    email: actor.email,
    target,
    verdict,
    text,
  });
}
