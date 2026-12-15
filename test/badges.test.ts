import { describe, expect, it } from "vitest";
import {
  BADGES,
  STREAK_BADGE_DAYS,
  earnedBadgeIds,
  planPopups,
  type BadgeContext,
} from "../src/lib/domain/badges.ts";

const base: BadgeContext = {
  submitCount: 0,
  streak: { longest: 0, comebacks: 0 },
  ratedCount: 0,
  committeeComplete: false,
  lessonsDone: 0,
  moduleComplete: false,
};

describe("odznaki", () => {
  it("nowa osoba nie ma żadnej odznaki", () => {
    expect(earnedBadgeIds(base)).toEqual([]);
  });

  it("pierwszy oddany quest daje Pierwszy krok", () => {
    expect(earnedBadgeIds({ ...base, submitCount: 1 })).toContain("first-step");
  });

  it("serie liczą się z najdłuższej serii w historii", () => {
    const seven = earnedBadgeIds({ ...base, streak: { longest: 7, comebacks: 0 } });
    expect(seven).toContain("streak-3");
    expect(seven).toContain("streak-7");
    expect(seven).not.toContain("streak-14");
    const all = earnedBadgeIds({ ...base, streak: { longest: 180, comebacks: 0 } });
    expect(all.filter((id) => id.startsWith("streak-"))).toHaveLength(STREAK_BADGE_DAYS.length);
    expect(STREAK_BADGE_DAYS).toEqual([3, 7, 14, 30, 60, 90, 120, 180]);
  });

  it("powrót, pierwsza ocena i ukończona Komisja mają własne warunki", () => {
    expect(earnedBadgeIds({ ...base, streak: { longest: 0, comebacks: 1 } })).toContain("comeback");
    expect(earnedBadgeIds({ ...base, ratedCount: 1 })).toContain("first-rating");
    expect(earnedBadgeIds({ ...base, committeeComplete: true })).toContain("committee-complete");
  });

  it("definicje mają unikalne id, nazwę i podpowiedź", () => {
    const ids = BADGES.map((b) => b.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const b of BADGES) {
      expect(b.name.length).toBeGreaterThan(0);
      expect(b.hint.length).toBeGreaterThan(0);
    }
  });

  it("odznaki Matrycy mają zakres matryca, reszta platforma", () => {
    const scope = Object.fromEntries(BADGES.map((b) => [b.id, b.scope]));
    expect(scope["first-rating"]).toBe("matryca");
    expect(scope["committee-complete"]).toBe("matryca");
    expect(scope["first-step"]).toBe("platforma");
    expect(scope["streak-30"]).toBe("platforma");
    expect(scope["comeback"]).toBe("platforma");
  });
});

describe("plan pop-inów", () => {
  it("nic do pokazania", () => {
    expect(planPopups([])).toEqual({ kind: "none" });
  });
  it("do trzech odznak pokazuje pojedynczo", () => {
    expect(planPopups(["a", "b", "c"])).toEqual({ kind: "single", items: ["a", "b", "c"] });
  });
  it("więcej niż trzy zbiera w jedno podsumowanie", () => {
    expect(planPopups(["a", "b", "c", "d"])).toEqual({ kind: "summary", count: 4 });
  });
});
