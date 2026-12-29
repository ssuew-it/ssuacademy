import { z } from "zod";
import { COMMITTEES, authorize, committeesOf } from "../auth/authorize.ts";
import { EVENT_POINTS } from "../domain/gamification.ts";
import { dayKey } from "../domain/time.ts";
import { isTrial, questsForTrack } from "../domain/tracks.ts";
import type { Repository } from "../repo/repository.ts";
import type { Row } from "../repo/schema.ts";
import { UserError, loadParticipantContext } from "./participant.ts";

// Pilotaż: ankieta po ostatnim queście i widok ukończeń dla superadmina.

export const COMPLETION_TARGET = 0.8;
export const TIME_FIT = ["ZA MAŁO", "W SAM RAZ", "ZA DUŻO"] as const;
export type TimeFit = (typeof TIME_FIT)[number];

const surveySchema = z.object({
  rating: z.number().int().min(1).max(5),
  timeFit: z.enum(TIME_FIT),
  comment: z.string().trim().max(2000).optional(),
});
export type SurveyInput = z.input<typeof surveySchema>;

export type SurveyState = "locked" | "open" | "done";

export async function getSurveyState(
  repo: Repository,
  email: string | null | undefined,
  committee?: string,
  now = new Date(),
): Promise<SurveyState> {
  const actor = await authorize(repo, email, { role: "participant" }, "survey");
  const ctx = await loadParticipantContext(repo, actor, { committee, now });
  if (ctx.surveyDone) return "done";
  const all = ctx.quests.length > 0 && ctx.quests.every((q) => ctx.mySubmissions.has(q.id));
  return ctx.consented && all ? "open" : "locked";
}

export async function submitSurvey(
  repo: Repository,
  email: string | null | undefined,
  input: SurveyInput,
  now = new Date(),
  committeeParam?: string,
): Promise<{ pointsEarned: number }> {
  const actor = await authorize(repo, email, { role: "participant" }, "survey:submit");
  const parsed = surveySchema.safeParse(input);
  if (!parsed.success) throw new UserError("Zaznacz odpowiedź w obu pytaniach.");

  const state = await getSurveyState(repo, email, committeeParam, now);
  if (state === "done") return { pointsEarned: 0 };
  if (state === "locked") throw new UserError("Ankieta otworzy się po ostatnim queście.");
  const { semester, committee } = await loadParticipantContext(repo, actor, { committee: committeeParam, now });

  // Zakładka powstaje sama przy pierwszej ankiecie, bez ręcznego kroku w arkuszu.
  await repo.ensureTabs(["feedback"]);
  // Celowo bez e-maila i bez godziny: ma być szczerze.
  await repo.append("feedback", {
    semester,
    committee,
    day: dayKey(now),
    rating: String(parsed.data.rating),
    timeFit: parsed.data.timeFit,
    comment: parsed.data.comment ?? "",
  });
  await repo.append("events", {
    id: crypto.randomUUID(),
    email: actor.email,
    type: "SURVEY",
    points: String(EVENT_POINTS.SURVEY),
    at: now.toISOString(),
    meta: JSON.stringify({ semester, committee }),
  });
  return { pointsEarned: EVENT_POINTS.SURVEY };
}

export interface CommitteeProgress {
  committee: string;
  /** Świeżątka mają osobne zadania, więc liczymy je osobno. */
  trial: boolean;
  totalQuests: number;
  people: { name: string; submitted: number }[];
  completed: number;
  started: number;
  /** Ile osób musi skończyć, żeby osiągnąć cel. */
  target: number;
}

export interface PilotProgress {
  semester: string;
  committees: CommitteeProgress[];
  survey: {
    /** false, gdy nie udało się odczytać zakładki (np. jeszcze nie istnieje). */
    available: boolean;
    count: number;
    average: number | null;
    timeFit: Record<TimeFit, number>;
    comments: { committee: string; text: string }[];
  };
}

const isTrue = (v: string) => ["true", "tak", "1", "yes"].includes(v.trim().toLowerCase());

export async function getPilotProgress(repo: Repository, email: string | null | undefined): Promise<PilotProgress> {
  await authorize(repo, email, { role: "superadmin" }, "pilot-progress");
  const [members, quests, submissions, config] = await Promise.all([
    repo.readAll("members"),
    repo.readAll("quests"),
    repo.readAll("submissions"),
    repo.readAll("config"),
  ]);
  const semester = config[0]?.semester || "bieżący";

  const done = new Map<string, Set<string>>();
  for (const s of submissions) {
    if (s.semester !== semester) continue;
    const key = s.email.trim().toLowerCase();
    done.set(key, (done.get(key) ?? new Set()).add(s.questId));
  }

  const committees: CommitteeProgress[] = [];
  for (const [committee, trial] of COMMITTEES.flatMap((c) => [[c, false], [c, true]] as const)) {
    const ids = questsForTrack(quests, trial ? "ŚWIEŻĄTKO" : "").filter((q) => q.committee.toUpperCase() === committee && isTrue(q.active)).map((q) => q.id);
    if (ids.length === 0) continue;
    const people = members
      .filter(
        (m) =>
          isTrue(m.active) &&
          isTrial(m.track) === trial &&
          committeesOf(m.committee).includes(committee) &&
          m.roles.toUpperCase().split(/[,;\s]+/).includes("UCZESTNIK"),
      )
      .map((m) => {
        const mine = done.get(m.email.trim().toLowerCase());
        return { name: m.fullName || m.email, submitted: ids.filter((id) => mine?.has(id)).length };
      })
      .sort((a, b) => a.name.localeCompare(b.name, "pl"));
    if (trial && people.length === 0) continue;
    committees.push({
      committee,
      trial,
      totalQuests: ids.length,
      people,
      completed: people.filter((p) => p.submitted === ids.length).length,
      started: people.filter((p) => p.submitted > 0 && p.submitted < ids.length).length,
      target: Math.ceil(people.length * COMPLETION_TARGET),
    });
  }

  let rows: Row<"feedback">[] = [];
  let available = true;
  try {
    rows = (await repo.readAll("feedback")).filter((r) => r.semester === semester);
  } catch (err) {
    available = false;
    console.error("[pilot] nie udało się odczytać zakładki Ankieta", err);
  }
  const ratings = rows.map((r) => Number(r.rating)).filter((n) => n >= 1 && n <= 5);
  return {
    semester,
    committees,
    survey: {
      available,
      count: rows.length,
      average: ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : null,
      timeFit: Object.fromEntries(TIME_FIT.map((t) => [t, rows.filter((r) => r.timeFit === t).length])) as Record<TimeFit, number>,
      comments: rows.filter((r) => r.comment.trim()).map((r) => ({ committee: r.committee, text: r.comment })),
    },
  };
}
