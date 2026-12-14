import { describe, expect, it } from "vitest";
import {
  computeStreak,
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

describe("seria dni", () => {
  it("brak aktywności = brak serii", () => {
    expect(computeStreak([], "2026-12-14")).toMatchObject({ current: 0, alive: false });
  });
  it("kolejne dni budują serię", () => {
    const s = computeStreak(["2026-12-12", "2026-12-13", "2026-12-14"], "2026-12-14");
    expect(s).toMatchObject({ current: 3, alive: true, activeToday: true, freezeUsed: false });
  });
  it("seria żyje, gdy ostatnia aktywność była wczoraj", () => {
    const s = computeStreak(["2026-12-12", "2026-12-13"], "2026-12-14");
    expect(s).toMatchObject({ current: 2, alive: true, activeToday: false });
  });
  it("jedna przerwa w środku jest wybaczona (zamrożenie), druga kończy serię", () => {
    // 10, (11 brak), 12, 13  -> zamrożenie ratuje 11
    const ok = computeStreak(["2026-12-10", "2026-12-12", "2026-12-13"], "2026-12-13");
    expect(ok).toMatchObject({ current: 4, freezeUsed: true });
    // 8, (9 brak), 10, (11 brak), 12, 13 -> druga przerwa ucina
    const cut = computeStreak(
      ["2026-12-08", "2026-12-10", "2026-12-12", "2026-12-13"],
      "2026-12-13",
    );
    expect(cut.current).toBe(4);
  });
  it("przerwa dłuższa niż 2 doby zeruje serię, ale nie jest karą punktową", () => {
    expect(computeStreak(["2026-12-10"], "2026-12-14")).toMatchObject({
      current: 0,
      alive: false,
    });
  });
  it("ignoruje duplikaty dni", () => {
    const s = computeStreak(["2026-12-14", "2026-12-14", "2026-12-14"], "2026-12-14");
    expect(s.current).toBe(1);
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
  const streak = { current: 0, alive: false, activeToday: false, freezeUsed: false };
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
});
