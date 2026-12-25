import { describe, expect, it } from "vitest";
import {
  guideLine,
  progressRatio,
  questLocks,
  totalPoints,
} from "../src/lib/domain/gamification.ts";
import { dayDiff, dayKey } from "../src/lib/domain/time.ts";

describe("czas", () => {
  it("liczy dobę w strefie Europe/Warsaw, nie w UTC", () => {
    // 23:30 UTC 14 grudnia to już 00:30 15 grudnia w Warszawie (CET)
    expect(dayKey("2026-12-14T23:30:00Z")).toBe("2026-12-15");
    expect(dayKey("2026-12-14T10:00:00Z")).toBe("2026-12-14");
  });
  it("liczy różnicę dób", () => {
    expect(dayDiff("2026-12-14", "2026-12-16")).toBe(2);
    expect(dayDiff("2026-12-31", "2027-01-01")).toBe(1);
  });
});

describe("punkty", () => {
  it("sumuje punkty zdarzeń i ignoruje wartości nieliczbowe", () => {
    expect(
      totalPoints([
        { type: "CONSENT", points: 10, at: "x" },
        { type: "SUBMIT", points: 20, at: "x" },
        { type: "?", points: Number.NaN, at: "x" },
      ]),
    ).toBe(30);
  });
});

describe("postęp", () => {
  it("zgoda wstępnie wypełnia pasek (endowed progress)", () => {
    expect(progressRatio({ consented: false, submitted: 0, total: 5 })).toBe(0);
    expect(progressRatio({ consented: true, submitted: 0, total: 5 })).toBeCloseTo(1 / 6);
  });
  it("kończy się na 100%", () => {
    expect(progressRatio({ consented: true, submitted: 5, total: 5 })).toBe(1);
  });
});

describe("questLocks: kolejność i cooldown jeden quest dziennie", () => {
  const ids = ["P-A", "P-B", "P-C"];
  const now = new Date("2026-12-14T10:00:00Z");

  it("na starcie otwarty jest tylko pierwszy quest", () => {
    const l = questLocks({ orderedQuestIds: ids, submittedAt: new Map(), now });
    expect(l.get("P-A")).toEqual({ state: "open" });
    expect(l.get("P-B")).toEqual({ state: "locked_order", waitingFor: 1 });
    expect(l.get("P-C")).toEqual({ state: "locked_order", waitingFor: 2 });
  });
  it("po oddaniu questa tego samego dnia następny czeka do jutra", () => {
    const l = questLocks({
      orderedQuestIds: ids,
      submittedAt: new Map([["P-A", "2026-12-14T08:00:00Z"]]),
      now,
    });
    expect(l.get("P-A")).toEqual({ state: "done" });
    expect(l.get("P-B")).toEqual({ state: "locked_cooldown" });
  });
  it("następnego dnia kolejny quest się odblokowuje", () => {
    const l = questLocks({
      orderedQuestIds: ids,
      submittedAt: new Map([["P-A", "2026-12-14T08:00:00Z"]]),
      now: new Date("2026-12-15T09:00:00Z"),
    });
    expect(l.get("P-B")).toEqual({ state: "open" });
  });
});

describe("maskotka: ton i pozy", () => {
  const streak = { current: 0, alive: false, activeToday: false, freezeUsed: false, freezes: 0, longest: 0, comebacks: 0, frozenDays: [] };
  it("przed zgodą wita i mówi, że to nie egzamin", () => {
    const g = guideLine({ consented: false, submitted: 0, total: 5, streak, cooldownActive: false });
    expect(g.pose).toBe("wita");
    expect(g.text).toMatch(/nie egzamin/i);
  });
  it("po komplecie świętuje, a w cooldownie śpi", () => {
    expect(
      guideLine({ consented: true, submitted: 5, total: 5, streak, cooldownActive: false }).pose,
    ).toBe("swietuje");
    expect(
      guideLine({ consented: true, submitted: 1, total: 5, streak, cooldownActive: true }).pose,
    ).toBe("spi");
  });
  it("w Komisji bez questów nie zaprasza do pierwszego questa", () => {
    const g = guideLine({ consented: true, submitted: 0, total: 0, streak, cooldownActive: false });
    expect(g.pose).toBe("spi");
    expect(g.text).not.toContain("pierwszego questa");
  });

  it("po uratowaniu serii zamrożeniem mówi o tym spokojnie", () => {
    const frozen = { ...streak, current: 8, alive: true, freezeUsed: true, longest: 8 };
    const g = guideLine({ consented: true, submitted: 1, total: 5, streak: frozen, cooldownActive: false });
    expect(g.pose).toBe("wspiera");
    expect(g.text).toBe("Zamroziłem Ci serię, jesteś na bieżąco.");
  });
});
