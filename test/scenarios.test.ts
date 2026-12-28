import { describe, expect, it, vi } from "vitest";
import { MemoryRepository } from "../src/lib/repo/repository.ts";
import type { Row, TabKey } from "../src/lib/repo/schema.ts";
import { PROMOCJA_QUESTS } from "../src/lib/seed/promocja.ts";
import { PROMOCJA_RUBRICS } from "../src/lib/seed/rubrics.ts";
import { acceptConsent, getDashboard, getQuest, submitQuest } from "../src/lib/services/participant.ts";
import { getSubmissionForReview } from "../src/lib/services/review.ts";

const REV = "rev@samorzad.ue.wroc.pl";
const person = (i: number) => `osoba${i}@samorzad.ue.wroc.pl`;
const DAY1 = new Date("2026-12-14T10:00:00Z");
const DAY2 = new Date("2026-12-15T10:00:00Z");

const scenario = (id: string, questId: string, project: string, active = "TRUE") => ({
  id,
  questId,
  project,
  message: `wiadomość ${id}`,
  reviewNote: `TAJNE ${id}`,
  active,
});

const SCENARIOS = [
  scenario("PA-a", "P-A", "animalia"),
  scenario("PA-b", "P-A", "wigilia"),
  scenario("PA-c", "P-A", "adapciak"),
  scenario("PA-off", "P-A", "logo", "FALSE"),
  scenario("PB-a", "P-B", "animalia"),
  scenario("PB-b", "P-B", "wigilia"),
  scenario("PB-c", "P-B", "adapciak"),
];

function seedInto<T extends MemoryRepository>(r: T, scenarios: Partial<Row<"scenarios">>[] = SCENARIOS): T {
  r.seed("config", [{ semester: "2026/27L", clauseVersion: "v1" }])
    .seed("members", [
      ...Array.from({ length: 9 }, (_, i) => ({ email: person(i), committee: "PROMOCJA", roles: "UCZESTNIK", active: "TRUE" })),
      { email: REV, committee: "PROMOCJA", roles: "REVIEWER", active: "TRUE" },
    ])
    .seed("quests", PROMOCJA_QUESTS)
    .seed("rubrics", PROMOCJA_RUBRICS)
    .seed("scenarios", scenarios);
  return r;
}
const repo = (scenarios?: Partial<Row<"scenarios">>[]) => seedInto(new MemoryRepository(), scenarios);

const post = { questId: "P-A", confidence: 3, link: "https://canva.com/design/abc", text: "Wpadajcie na wydarzenie!" };
const drawn = async (r: MemoryRepository) =>
  (await r.readAll("events")).filter((e) => e.type === "SCENARIO").map((e) => JSON.parse(e.meta));

describe("losowanie scenariusza", () => {
  it("losuje przy otwarciu i pamięta wynik", async () => {
    const r = repo();
    await acceptConsent(r, person(0), DAY1);
    const first = await getQuest(r, person(0), "P-A", DAY1);
    expect(first.scenario).toMatch(/^wiadomość PA-[abc]$/);
    expect(first.needsConsent).toBeFalsy();
    expect((await getQuest(r, person(0), "P-A", DAY1)).scenario).toBe(first.scenario);
    expect(await drawn(r)).toHaveLength(1);
  });

  it("nie losuje przed zgodą ani dla zablokowanego questa", async () => {
    const r = repo();
    const early = await getQuest(r, person(0), "P-A", DAY1);
    expect(early.scenario).toBeUndefined();
    expect(early.needsConsent).toBe(true);
    await acceptConsent(r, person(0), DAY1);
    expect((await getQuest(r, person(0), "P-B", DAY1)).scenario).toBeUndefined();
    expect(await drawn(r)).toHaveLength(0);
  });

  it("rozdziela scenariusze po równo i pomija nieaktywne", async () => {
    const r = repo();
    for (let i = 0; i < 9; i++) {
      await acceptConsent(r, person(i), DAY1);
      await getQuest(r, person(i), "P-A", DAY1);
    }
    const count = Map.groupBy(await drawn(r), (m) => m.scenarioId);
    expect([...count].map(([id, l]) => [id, l.length]).sort()).toEqual([["PA-a", 3], ["PA-b", 3], ["PA-c", 3]]);
  });

  it("nie daje tej samej osobie drugi raz tego samego projektu", async () => {
    const r = repo();
    for (let i = 0; i < 9; i++) {
      await acceptConsent(r, person(i), DAY1);
      const a = await getQuest(r, person(i), "P-A", DAY1);
      await submitQuest(r, person(i), post, DAY1);
      const b = await getQuest(r, person(i), "P-B", DAY2);
      expect(b.scenario!.at(-1)).not.toBe(a.scenario!.at(-1));
    }
  });

  it("gdy wszystkie projekty już były, i tak coś losuje", async () => {
    const r = repo([scenario("PA-a", "P-A", "animalia"), scenario("PB-a", "P-B", "animalia")]);
    await acceptConsent(r, person(0), DAY1);
    await getQuest(r, person(0), "P-A", DAY1);
    await submitQuest(r, person(0), post, DAY1);
    expect((await getQuest(r, person(0), "P-B", DAY2)).scenario).toBe("wiadomość PB-a");
  });

  it("wyłączenie scenariusza nie zmienia go osobie, która już go ma", async () => {
    const r = repo([scenario("PA-a", "P-A", "animalia")]);
    await acceptConsent(r, person(0), DAY1);
    await getQuest(r, person(0), "P-A", DAY1);
    r.seed("scenarios", [scenario("PA-a", "P-A", "animalia", "FALSE"), scenario("PA-b", "P-A", "wigilia")]);
    expect((await getQuest(r, person(0), "P-A", DAY1)).scenario).toBe("wiadomość PA-a");
  });

  it("samo otwarcie questa nie daje punktów ani nie przedłuża serii", async () => {
    const r = repo();
    await acceptConsent(r, person(0), DAY1);
    const before = await getDashboard(r, person(0), DAY2);
    await getQuest(r, person(0), "P-A", DAY2);
    const after = await getDashboard(r, person(0), DAY2);
    expect(after.points).toBe(before.points);
    expect(after.streak).toEqual(before.streak);
  });
});

describe("notatka dla oceniających", () => {
  it("nie trafia do uczestnika, a oceniający widzi wylosowany scenariusz", async () => {
    const r = repo();
    await acceptConsent(r, person(0), DAY1);
    const q = await getQuest(r, person(0), "P-A", DAY1);
    expect(JSON.stringify(q)).not.toContain("TAJNE");
    expect(JSON.stringify(await getDashboard(r, person(0), DAY1))).not.toContain("TAJNE");

    const { submissionId } = await submitQuest(r, person(0), post, DAY1);
    const s = await getSubmissionForReview(r, REV, submissionId);
    expect(s.scenario?.message).toBe(q.scenario);
    expect(s.scenario?.reviewNote).toMatch(/^TAJNE PA-/);
    expect(JSON.stringify(s)).not.toContain("osoba0");
  });
});

describe("arkusz bez zakładki Scenariusze", () => {
  class NoTab extends MemoryRepository {
    message = "Unable to parse range: 'Scenariusze'";
    async readAll<T extends TabKey>(tab: T): Promise<Row<T>[]> {
      if (tab === "scenarios") throw new Error(this.message);
      return super.readAll(tab);
    }
  }

  it("quest działa jak dotąd", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const r = seedInto(new NoTab());
    await acceptConsent(r, person(0), DAY1);
    expect((await getQuest(r, person(0), "P-A", DAY1)).scenario).toBeUndefined();
    const { submissionId } = await submitQuest(r, person(0), post, DAY1);
    expect((await getSubmissionForReview(r, REV, submissionId)).scenario).toBeNull();
  });

  it("inny błąd odczytu nie udaje braku scenariuszy", async () => {
    const r = seedInto(new NoTab());
    r.message = "Quota exceeded";
    await acceptConsent(r, person(0), DAY1);
    await expect(getQuest(r, person(0), "P-A", DAY1)).rejects.toThrow("Quota");
  });
});
