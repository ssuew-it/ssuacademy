import { describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "../src/lib/auth/authorize.ts";
import { MemoryRepository } from "../src/lib/repo/repository.ts";
import { PROMOCJA_QUESTS } from "../src/lib/seed/promocja.ts";
import { PROMOCJA_RUBRICS } from "../src/lib/seed/rubrics.ts";
import { UserError, getDashboard } from "../src/lib/services/participant.ts";
import {
  getRevealed,
  getReviewQueue,
  getSubmissionForReview,
  saveRatings,
} from "../src/lib/services/review.ts";

const REV = "rev@samorzad.ue.wroc.pl";
const REV_HR = "revhr@samorzad.ue.wroc.pl";
const ADMIN = "admin@samorzad.ue.wroc.pl";
const ANNA = "anna@samorzad.ue.wroc.pl";
const BORYS = "borys@samorzad.ue.wroc.pl";
const HANIA = "hania@samorzad.ue.wroc.pl";

const NOW = new Date("2026-12-20T10:00:00Z");

function sub(id: string, email: string, questId: string) {
  return {
    id,
    email,
    questId,
    semester: "2026/27L",
    confidenceBefore: "3",
    answer: JSON.stringify({ text: "Treść odpowiedzi", link: "https://canva.com/x" }),
    status: "AWAITING_REVIEW",
    submittedAt: "2026-12-14T10:00:00Z",
  };
}

function repo() {
  return new MemoryRepository()
    .seed("config", [{ semester: "2026/27L", superadmins: ADMIN, clauseVersion: "v1" }])
    .seed("members", [
      { email: REV, fullName: "Ala Reviewer", committee: "PROMOCJA", roles: "REVIEWER", active: "TRUE" },
      { email: REV_HR, committee: "HR", roles: "REVIEWER", active: "TRUE" },
      { email: ANNA, fullName: "Anna Nowak", committee: "PROMOCJA", roles: "UCZESTNIK", track: "ŚWIEŻAK", active: "TRUE" },
      { email: BORYS, fullName: "Borys Kowal", committee: "PROMOCJA", roles: "UCZESTNIK", track: "DZIAŁACZ", active: "TRUE" },
      { email: HANIA, fullName: "Hania HR", committee: "HR", roles: "UCZESTNIK", active: "TRUE" },
    ])
    .seed("quests", [
      ...PROMOCJA_QUESTS,
      { id: "H-A", committee: "HR", order: "1", title: "Scenariusz", prompt: "x", answerType: "TEKST", minutes: "10", gradingMode: "RUBRYKA", active: "TRUE" },
    ])
    .seed("rubrics", PROMOCJA_RUBRICS)
    .seed("submissions", [
      sub("aaaaaaaa-0000-4000-8000-000000000001", ANNA, "P-A"),
      sub("bbbbbbbb-0000-4000-8000-000000000002", BORYS, "P-A"),
      sub("cccccccc-0000-4000-8000-000000000003", HANIA, "H-A"),
    ]);
}

const A = "aaaaaaaa-0000-4000-8000-000000000001";
const B = "bbbbbbbb-0000-4000-8000-000000000002";

const fullRating = (id: string, level: 1 | 2 | 3 = 2) => ({
  submissionId: id,
  ratings: ["PA-1", "PA-2", "PA-3", "PA-4"].map((criterionId) => ({ criterionId, level, comment: "" })),
});

describe("kolejka oceniania: anonimowość i izolacja", () => {
  it("reviewer widzi tylko swoją Komisję, a kolejka nie zawiera nazwisk ani e-maili", async () => {
    const q = await getReviewQueue(repo(), REV);
    expect(q.committee).toBe("PROMOCJA");
    const json = JSON.stringify(q);
    expect(json).not.toMatch(/anna|borys|nowak|kowal|@samorzad/i);
    expect(json).not.toContain("Hania");
    const pa = q.groups.find((g) => g.questId === "P-A")!;
    expect(pa.pending.map((p) => p.code).sort()).toEqual(["AAAAAA", "BBBBBB"]);
    expect(q.groups.some((g) => g.questId === "H-A")).toBe(false);
  });

  it("widok oceny nie ujawnia autora", async () => {
    const s = await getSubmissionForReview(repo(), REV, A);
    const json = JSON.stringify(s);
    expect(json).not.toMatch(/anna|nowak|@samorzad|submittedAt|2026-12-14/i);
    expect(s.criteria).toHaveLength(4);
    expect(s.criteria[0].levels.map((l) => l.level)).toEqual([1, 2, 3]);
  });

  it("reviewer innej Komisji i uczestnik dostają odmowę, a odmowa trafia do Log", async () => {
    const r = repo();
    await expect(getSubmissionForReview(r, REV_HR, A)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(getReviewQueue(r, ANNA)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(saveRatings(r, REV_HR, fullRating(A))).rejects.toBeInstanceOf(ForbiddenError);
    expect((await r.readAll("log")).length).toBeGreaterThanOrEqual(3);
    expect(await r.readAll("ratings")).toHaveLength(0);
  });

  it("superadmin może przeglądać dowolną Komisję", async () => {
    const q = await getReviewQueue(repo(), ADMIN, "HR");
    expect(q.committee).toBe("HR");
    expect(q.groups[0].pending.map((p) => p.code)).toEqual(["CCCCCC"]);
  });
});

describe("zapis ocen", () => {
  it("wymaga ocenienia wszystkich kryteriów i poziomu 1..3", async () => {
    const r = repo();
    await expect(
      saveRatings(r, REV, { submissionId: A, ratings: [{ criterionId: "PA-1", level: 2 }] }),
    ).rejects.toBeInstanceOf(UserError);
    await expect(
      saveRatings(r, REV, { ...fullRating(A), ratings: fullRating(A).ratings.map((x) => ({ ...x, level: 5 as never })) }),
    ).rejects.toBeInstanceOf(UserError);
    expect(await r.readAll("ratings")).toHaveLength(0);
  });

  it("zapisuje oceny i wskazuje następne zgłoszenie, a drugi raz ocenić się nie da", async () => {
    const r = repo();
    const res = await saveRatings(r, REV, fullRating(A, 3), NOW);
    expect(res.nextSubmissionId).toBe(B);
    expect(await r.readAll("ratings")).toHaveLength(4);
    await expect(saveRatings(r, REV, fullRating(A, 1), NOW)).rejects.toThrow(/już ocenione/);
    await expect(getSubmissionForReview(r, REV, A)).rejects.toThrow(/już ocenione/);
  });

  it("ocena idzie jednym zapisem, więc nie zostanie urwana w połowie kryteriów", async () => {
    const r = repo();
    const append = vi.spyOn(r, "append");
    await saveRatings(r, REV, fullRating(A, 3), NOW);
    expect(append.mock.calls.filter(([tab]) => tab === "ratings")).toHaveLength(1);
  });

  it("nie pozwala oceniać własnego zgłoszenia (superadmin jako uczestnik)", async () => {
    const r = repo().seed("members", [
      { email: ADMIN, fullName: "Admin", committee: "PROMOCJA", roles: "UCZESTNIK", active: "TRUE" },
      { email: REV, committee: "PROMOCJA", roles: "REVIEWER", active: "TRUE" },
    ]);
    await r.append("submissions", sub("dddddddd-0000-4000-8000-000000000004", ADMIN, "P-A"));
    const own = "dddddddd-0000-4000-8000-000000000004";
    await expect(getSubmissionForReview(r, ADMIN, own)).rejects.toThrow(/Własnych/);
    const q = await getReviewQueue(r, ADMIN, "PROMOCJA");
    expect(q.groups[0].pending.map((p) => p.id)).not.toContain(own);
  });

  it("quest bez rubryki nie da się ocenić", async () => {
    const r = repo().seed("rubrics", []);
    await expect(saveRatings(r, REV, fullRating(A))).rejects.toThrow(/rubryki/);
  });
});

describe("odsłonięcie autorów", () => {
  it("nazwiska są ukryte, dopóki cała partia nie jest oceniona", async () => {
    const r = repo();
    await saveRatings(r, REV, fullRating(A, 3), NOW);
    expect(await getRevealed(r, REV)).toEqual([]);
  });

  it("po ocenie wszystkich zgłoszeń questa odsłania nazwiska i średnie", async () => {
    const r = repo();
    await saveRatings(r, REV, fullRating(A, 3), NOW);
    await saveRatings(r, REV, fullRating(B, 1), NOW);
    const rows = await getRevealed(r, REV);
    expect(rows).toHaveLength(2);
    expect(rows.find((x) => x.fullName === "Anna Nowak")).toMatchObject({ average: 3, track: "ŚWIEŻAK", questId: "P-A" });
    expect(rows.find((x) => x.fullName === "Borys Kowal")?.average).toBe(1);
  });

  it("odsłonięcie nie przecieka między Komisjami", async () => {
    const r = repo();
    await saveRatings(r, REV, fullRating(A), NOW);
    await saveRatings(r, REV, fullRating(B), NOW);
    const hr = await getRevealed(r, REV_HR);
    expect(JSON.stringify(hr)).not.toMatch(/Anna|Borys/);
  });
});

describe("uczestnik widzi tylko fakt oceny", () => {
  it("po ocenie dashboard oznacza quest jako oceniony, bez szczegółów", async () => {
    const r = repo();
    await r.append("events", { id: "e1", email: ANNA, type: "CONSENT", points: "10", at: "2026-12-14T09:00:00Z", meta: '{"clause":"v1"}' });
    const before = await getDashboard(r, ANNA, NOW);
    expect(before.quests[0].reviewed).toBe(false);
    await saveRatings(r, REV, fullRating(A, 3), NOW);
    const after = await getDashboard(r, ANNA, NOW);
    expect(after.quests[0].reviewed).toBe(true);
    expect(JSON.stringify(after)).not.toContain("reviewer");
  });
});
