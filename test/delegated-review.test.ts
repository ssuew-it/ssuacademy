import { describe, expect, it } from "vitest";
import { MemoryRepository } from "../src/lib/repo/repository.ts";
import { PROMOCJA_QUESTS } from "../src/lib/seed/promocja.ts";
import { PROMOCJA_RUBRICS } from "../src/lib/seed/rubrics.ts";
import { ForbiddenError } from "../src/lib/auth/authorize.ts";
import { getHeatmap } from "../src/lib/services/development.ts";
import { getRevealed, getReviewQueue, getSubmissionForReview, saveRatings } from "../src/lib/services/review.ts";

const BOARD = "zarzad@samorzad.ue.wroc.pl";
const DELEGATE = "delegat@samorzad.ue.wroc.pl";
const SECOND = "delegat2@samorzad.ue.wroc.pl";
const ADMIN = "admin@samorzad.ue.wroc.pl";
const ANNA = "anna@samorzad.ue.wroc.pl";
const SEM = "2026/27L";

const id = (n: number) => `${String(n).repeat(8)}-0000-4000-8000-00000000000${n}`;

function sub(subId: string, email: string, questId: string, semester = SEM) {
  return {
    id: subId,
    email,
    questId,
    semester,
    confidenceBefore: "3",
    answer: JSON.stringify({ text: "Treść odpowiedzi" }),
    status: "AWAITING_REVIEW",
    submittedAt: "2026-12-14T10:00:00Z",
  };
}

function repo(own: ReturnType<typeof sub>[] = []) {
  return new MemoryRepository()
    .seed("config", [{ semester: SEM, superadmins: ADMIN, clauseVersion: "v1" }])
    .seed("members", [
      { email: BOARD, fullName: "Zofia Zarząd", committee: "PROMOCJA", roles: "REVIEWER", active: "TRUE" },
      { email: DELEGATE, fullName: "Dora Delegat", committee: "PROMOCJA", roles: "UCZESTNIK,ZASTEPCA_REVIEWERA", active: "TRUE" },
      { email: SECOND, fullName: "Darek Drugi", committee: "PROMOCJA", roles: "UCZESTNIK,ZASTEPCA_REVIEWERA", active: "TRUE" },
      { email: ADMIN, fullName: "Adam Admin", committee: "PROMOCJA", roles: "UCZESTNIK", active: "TRUE" },
      { email: ANNA, fullName: "Anna Nowak", committee: "PROMOCJA", roles: "UCZESTNIK", active: "TRUE" },
    ])
    .seed("quests", PROMOCJA_QUESTS)
    .seed("rubrics", PROMOCJA_RUBRICS)
    .seed("submissions", [sub(id(1), ANNA, "P-A"), ...own]);
}

const rating = (submissionId: string) => ({
  submissionId,
  ratings: ["PA-1", "PA-2", "PA-3", "PA-4"].map((criterionId) => ({ criterionId, level: 2 as const })),
});

const group = async (r: MemoryRepository, email: string, questId = "P-A") =>
  (await getReviewQueue(r, email)).groups.find((g) => g.questId === questId)!;

describe("oddelegowany recenzent, który sam jest uczestnikiem", () => {
  it("nie otworzy heatmapy z wynikami Komisji, a Członek Zarządu tak", async () => {
    await expect(getHeatmap(repo(), DELEGATE)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(getHeatmap(repo(), BOARD)).resolves.toMatchObject({ committee: "PROMOCJA" });
  });

  it("nie dostaje zgłoszeń z questa, którego sam nie oddał", async () => {
    const g = await group(repo(), DELEGATE);
    expect(g.locked).toBe(true);
    expect(g.pending).toEqual([]);
  });

  it("nie otworzy ani nie oceni takiego zgłoszenia z bezpośredniego adresu", async () => {
    const r = repo();
    await expect(getSubmissionForReview(r, DELEGATE, id(1))).rejects.toThrow(/najpierw oddaj/i);
    await expect(saveRatings(r, DELEGATE, rating(id(1)))).rejects.toThrow(/najpierw oddaj/i);
    expect(await r.readAll("ratings")).toHaveLength(0);
  });

  it("ocenia quest po oddaniu własnego rozwiązania", async () => {
    const r = repo([sub(id(2), DELEGATE, "P-A")]);
    const g = await group(r, DELEGATE);
    expect(g.locked).toBe(false);
    expect(g.pending.map((p) => p.id)).toEqual([id(1)]);
    await saveRatings(r, DELEGATE, rating(id(1)));
    expect(await r.readAll("ratings")).toHaveLength(4);
  });

  it("oddanie questa w innym semestrze nie odblokowuje oceniania", async () => {
    expect((await group(repo([sub(id(2), DELEGATE, "P-A", "2025/26L")]), DELEGATE)).locked).toBe(true);
  });

  it("po ocenie nie jest kierowany do questa, którego sam nie oddał", async () => {
    const r = repo([sub(id(2), DELEGATE, "P-A"), sub(id(3), ANNA, "P-B")]);
    expect((await saveRatings(r, DELEGATE, rating(id(1)))).nextSubmissionId).toBeNull();
  });

  it("nie widzi nazwisk po ocenieniu partii, a Członek Zarządu widzi", async () => {
    const r = repo([sub(id(2), DELEGATE, "P-A")]);
    await saveRatings(r, DELEGATE, rating(id(1)));
    await saveRatings(r, BOARD, rating(id(2)));
    expect(await getRevealed(r, DELEGATE)).toEqual([]);
    expect((await getReviewQueue(r, DELEGATE)).seesNames).toBe(false);
    expect((await getRevealed(r, BOARD)).map((x) => x.fullName).sort()).toEqual(["Anna Nowak", "Dora Delegat"]);
    expect((await getReviewQueue(r, BOARD)).seesNames).toBe(true);
  });
});

describe("kilku recenzentów w jednej Komisji", () => {
  it("Członek Zarządu i superadmin nie są blokowani", async () => {
    expect((await group(repo(), BOARD)).locked).toBe(false);
    expect((await group(repo(), ADMIN)).locked).toBe(false);
  });

  it("każdy dostaje te same zgłoszenia, ale w swojej stałej kolejności", async () => {
    const others = Array.from({ length: 8 }, (_, i) => sub(id(i + 2), `osoba${i}@samorzad.ue.wroc.pl`, "P-A"));
    const r = repo([...others, sub("dddddddd-0000-4000-8000-00000000000d", DELEGATE, "P-A")]);
    const board = (await group(r, BOARD)).pending.map((p) => p.id).filter((x) => !x.startsWith("d"));
    const delegate = (await group(r, DELEGATE)).pending.map((p) => p.id);
    expect([...delegate].sort()).toEqual([...board].sort());
    expect(delegate).not.toEqual(board);
    expect((await group(r, DELEGATE)).pending.map((p) => p.id)).toEqual(delegate);
  });

  it("zgłoszenie ocenione przez jedną osobę znika z kolejki drugiej", async () => {
    const r = repo([sub(id(2), DELEGATE, "P-A"), sub(id(3), SECOND, "P-A")]);
    await saveRatings(r, DELEGATE, rating(id(1)));
    expect((await group(r, SECOND)).pending.map((p) => p.id)).toEqual([id(2)]);
    await expect(saveRatings(r, SECOND, rating(id(1)))).rejects.toThrow(/już ocenione/);
  });
});
