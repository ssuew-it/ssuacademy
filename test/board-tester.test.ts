import { describe, expect, it } from "vitest";
import { decide, loadActor } from "../src/lib/auth/authorize.ts";
import { MemoryRepository } from "../src/lib/repo/repository.ts";
import { PROMOCJA_QUESTS } from "../src/lib/seed/promocja.ts";
import { PROMOCJA_RUBRICS } from "../src/lib/seed/rubrics.ts";
import { getDashboard } from "../src/lib/services/participant.ts";
import { planReminders } from "../src/lib/services/reminders.ts";
import { getRevealed, getReviewQueue, saveRatings } from "../src/lib/services/review.ts";

// Testy wewnętrzne: Członek Zarządu rozwiązuje questy i zarazem ocenia (REVIEWER,UCZESTNIK).
const BOARD = "zarzad@samorzad.ue.wroc.pl";
const ANNA = "anna@samorzad.ue.wroc.pl";
const SUB = "11111111-0000-4000-8000-000000000001";

const repo = () =>
  new MemoryRepository()
    .seed("config", [{ semester: "2026/27L", clauseVersion: "v2" }])
    .seed("members", [
      { email: BOARD, fullName: "Zofia Zarząd", committee: "PROMOCJA", roles: "REVIEWER, UCZESTNIK", active: "TRUE" },
      { email: ANNA, fullName: "Anna Nowak", committee: "PROMOCJA", roles: "UCZESTNIK", active: "TRUE" },
    ])
    .seed("quests", PROMOCJA_QUESTS)
    .seed("rubrics", PROMOCJA_RUBRICS)
    .seed("submissions", [
      { id: SUB, email: ANNA, questId: "P-A", semester: "2026/27L", answer: "{}", status: "AWAITING_REVIEW", submittedAt: "2026-12-14T10:00:00Z" },
    ]);

describe("Członek Zarządu z rolą uczestnika", () => {
  it("rozwiązuje questy i dalej sprawdza treści", async () => {
    const r = repo();
    expect((await getDashboard(r, BOARD)).quests.length).toBeGreaterThan(0);
    expect(decide(await loadActor(r, BOARD), { role: "content", committee: "PROMOCJA" })).toEqual({ ok: true });
  });

  it("ocenia bez oddawania własnego questa i po ocenieniu widzi nazwiska", async () => {
    const r = repo();
    const queue = await getReviewQueue(r, BOARD);
    expect(queue.seesNames).toBe(true);
    expect(queue.groups.find((g) => g.questId === "P-A")).toMatchObject({ locked: false, pending: [{ id: SUB }] });
    await saveRatings(r, BOARD, { submissionId: SUB, ratings: ["PA-1", "PA-2", "PA-3", "PA-4"].map((criterionId) => ({ criterionId, level: 2 })) });
    expect((await getRevealed(r, BOARD)).map((x) => x.fullName)).toEqual(["Anna Nowak"]);
  });

  it("dostaje przypomnienie o ocenianiu bez własnego rozwiązania", async () => {
    const mails = await planReminders(repo(), new Date("2026-12-28T07:00:00Z"));
    expect(mails.map((m) => [m.to, m.action])).toEqual([[BOARD, "REMINDER:REVIEW"]]);
  });
});
