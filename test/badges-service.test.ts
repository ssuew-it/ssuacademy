import { describe, expect, it } from "vitest";
import { ForbiddenError } from "../src/lib/auth/authorize.ts";
import { BADGES } from "../src/lib/domain/badges.ts";
import { MemoryRepository } from "../src/lib/repo/repository.ts";
import { PROMOCJA_QUESTS } from "../src/lib/seed/promocja.ts";
import { getBadges, markBadgesSeen } from "../src/lib/services/badges.ts";

const ALA = "ala@samorzad.ue.wroc.pl";
const REV = "rev@samorzad.ue.wroc.pl";
const NOW = new Date("2026-12-14T10:00:00Z");

function repo() {
  return new MemoryRepository()
    .seed("config", [{ superadmins: "admin@samorzad.ue.wroc.pl", semester: "2026/27L", clauseVersion: "v1" }])
    .seed("members", [
      { email: ALA, fullName: "Ala Testowa", committee: "PROMOCJA", roles: "UCZESTNIK", active: "TRUE" },
      { email: REV, committee: "PROMOCJA", roles: "REVIEWER", active: "TRUE" },
    ])
    .seed("quests", PROMOCJA_QUESTS);
}

function submitEvents(dayKeys: string[]) {
  return dayKeys.map((d, i) => ({
    id: `e${i}`,
    email: ALA,
    type: "SUBMIT",
    points: "20",
    at: `${d}T10:00:00Z`,
    meta: "{}",
  }));
}

const byId = (shelf: Awaited<ReturnType<typeof getBadges>>, id: string) => shelf.badges.find((b) => b.id === id)!;

describe("półka odznak", () => {
  it("osoba bez zdarzeń ma pustą półkę i zero zamrożeń", async () => {
    const shelf = await getBadges(repo(), ALA, NOW);
    expect(shelf.earnedCount).toBe(0);
    expect(shelf.total).toBe(BADGES.length);
    expect(shelf.freezes).toBe(0);
    expect(shelf.badges.every((b) => !b.earned && !b.unseen)).toBe(true);
  });

  it("trzy dni oddawania dają Pierwszy krok i Serię 3, obie nowe", async () => {
    const r = repo().seed("events", submitEvents(["2026-12-12", "2026-12-13", "2026-12-14"]));
    const shelf = await getBadges(r, ALA, NOW);
    expect(shelf.earnedCount).toBe(2);
    expect(byId(shelf, "first-step")).toMatchObject({ earned: true, unseen: true });
    expect(byId(shelf, "streak-3")).toMatchObject({ earned: true, unseen: true });
  });

  it("po oznaczeniu jako pokazana odznaka przestaje być nowa, reszta zostaje", async () => {
    const r = repo().seed("events", submitEvents(["2026-12-12", "2026-12-13", "2026-12-14"]));
    const res = await markBadgesSeen(r, ALA, ["streak-3"], NOW);
    expect(res).toEqual({ marked: ["streak-3"] });
    const shelf = await getBadges(r, ALA, NOW);
    expect(byId(shelf, "streak-3")).toMatchObject({ earned: true, unseen: false });
    expect(byId(shelf, "first-step").unseen).toBe(true);
  });

  it("powtórne oznaczenie nie dubluje wierszy", async () => {
    const r = repo().seed("events", submitEvents(["2026-12-12", "2026-12-13", "2026-12-14"]));
    await markBadgesSeen(r, ALA, ["streak-3"], NOW);
    const again = await markBadgesSeen(r, ALA, ["streak-3"], NOW);
    expect(again).toEqual({ marked: [] });
    expect(await r.readAll("badges")).toHaveLength(1);
  });

  it("podrobione lub nieznane id niczego nie zapisuje", async () => {
    const r = repo().seed("events", submitEvents(["2026-12-14"]));
    const res = await markBadgesSeen(r, ALA, ["streak-180", "nie-ma-takiej"], NOW);
    expect(res).toEqual({ marked: [] });
    expect(await r.readAll("badges")).toHaveLength(0);
  });

  it("odznaka raz pokazana zostaje zdobyta, mimo braku danych w bieżącym semestrze", async () => {
    const r = repo().seed("badges", [{ email: ALA, badgeId: "streak-7", shownAt: "2026-12-01T10:00:00Z" }]);
    const shelf = await getBadges(r, ALA, NOW);
    expect(byId(shelf, "streak-7")).toMatchObject({ earned: true, unseen: false });
    expect(shelf.earnedCount).toBe(1);
  });

  it("Pierwsza ocena, gdy reviewer ocenił pracę osoby", async () => {
    const r = repo()
      .seed("submissions", [
        { id: "s1", email: ALA, questId: "P-A", semester: "2026/27L", submittedAt: "2026-12-14T10:00:00Z" },
      ])
      .seed("ratings", [{ submissionId: "s1" }]);
    expect(byId(await getBadges(r, ALA, NOW), "first-rating").earned).toBe(true);
  });

  it("Komisja ukończona dopiero po oddaniu wszystkich questów", async () => {
    const sub = (questId: string) => ({
      id: `s-${questId}`,
      email: ALA,
      questId,
      semester: "2026/27L",
      submittedAt: "2026-12-14T10:00:00Z",
    });
    const all = PROMOCJA_QUESTS.map((q) => sub(q.id!));
    expect(byId(await getBadges(repo().seed("submissions", all), ALA, NOW), "committee-complete").earned).toBe(true);
    expect(
      byId(await getBadges(repo().seed("submissions", all.slice(1)), ALA, NOW), "committee-complete").earned,
    ).toBe(false);
  });

  it("siedem dni serii daje jedno zamrożenie w zapasie", async () => {
    const r = repo().seed(
      "events",
      submitEvents(["2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14"]),
    );
    expect((await getBadges(r, ALA, NOW)).freezes).toBe(1);
  });

  it("konto bez roli uczestnika ma pustą półkę (moduły są dla każdego z domeny)", async () => {
    const shelf = await getBadges(repo(), REV, NOW);
    expect(shelf.earnedCount).toBe(0);
  });

  it("brak adresu e-mail to ForbiddenError", async () => {
    await expect(getBadges(repo(), null, NOW)).rejects.toThrow(ForbiddenError);
  });
});

describe("brak zakładki Odznaki w arkuszu (wdrożenie przed setup:sheet)", () => {
  class NoBadgesTab extends MemoryRepository {
    async readAll<T extends Parameters<MemoryRepository["readAll"]>[0]>(tab: T) {
      if (tab === "badges") throw new Error("Unable to parse range: 'Odznaki'!A2:C");
      return super.readAll(tab);
    }
  }
  it("półka nadal się wczytuje, a odznaki liczą ze zdarzeń", async () => {
    const r = new NoBadgesTab()
      .seed("config", [{ superadmins: "admin@samorzad.ue.wroc.pl", semester: "2026/27L", clauseVersion: "v1" }])
      .seed("members", [{ email: ALA, fullName: "Ala", committee: "PROMOCJA", roles: "UCZESTNIK", active: "TRUE" }])
      .seed("quests", PROMOCJA_QUESTS)
      .seed("events", submitEvents(["2026-12-14"]));
    const shelf = await getBadges(r, ALA, NOW);
    expect(byId(shelf, "first-step")).toMatchObject({ earned: true, unseen: true });
  });
});
