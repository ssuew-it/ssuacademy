import { describe, expect, it } from "vitest";
import { replayStreak } from "../src/lib/domain/streak.ts";
import { CALENDAR_WEEKS, streakCalendar, streakHint } from "../src/lib/domain/streak-calendar.ts";
import { addDays, weekdayIndex } from "../src/lib/domain/time.ts";

const run = (from: string, n: number) => Array.from({ length: n }, (_, i) => addDays(from, i));
const stateOf = (weeks: ReturnType<typeof streakCalendar>, key: string) => weeks.flat().find((d) => d.key === key)?.state;

describe("daty kalendarza", () => {
  it("dodaje dni przez koniec roku i zmianę czasu", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-27", 2)).toBe("2027-03-29"); // w nocy 27/28 marca zmiana czasu
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });

  it("tydzień zaczyna się w poniedziałek", () => {
    expect(weekdayIndex("2026-12-21")).toBe(0);
    expect(weekdayIndex("2026-12-27")).toBe(6);
  });
});

describe("kalendarz serii", () => {
  it("pokazuje pełne tygodnie, a ostatni zawiera dziś", () => {
    for (const today of ["2026-12-21", "2026-12-25", "2026-12-27"]) {
      const weeks = streakCalendar([], today);
      expect(weeks).toHaveLength(CALENDAR_WEEKS);
      expect(weeks[0][0].key).toBe("2026-11-23");
      expect(weeks.at(-1)!.at(-1)!.key).toBe("2026-12-27");
      expect(weeks.flat().filter((d) => d.today).map((d) => d.key)).toEqual([today]);
    }
  });

  it("odróżnia aktywność, zamrożenie, zwykły dzień i przyszłość", () => {
    const weeks = streakCalendar([...run("2026-12-14", 7), "2026-12-22"], "2026-12-23");
    expect(stateOf(weeks, "2026-12-20")).toBe("active");
    expect(stateOf(weeks, "2026-12-21")).toBe("frozen");
    expect(stateOf(weeks, "2026-12-13")).toBe("idle");
    expect(stateOf(weeks, "2026-12-23")).toBe("idle");
    expect(stateOf(weeks, "2026-12-24")).toBe("future");
  });

  it("zamrożenie czekające na dziś też widać", () => {
    const weeks = streakCalendar(run("2026-12-14", 7), "2026-12-22");
    expect(stateOf(weeks, "2026-12-21")).toBe("frozen");
  });

  it("bez zapasu opuszczony dzień nie jest zamrożony", () => {
    const weeks = streakCalendar(["2026-12-21", "2026-12-23"], "2026-12-23");
    expect(stateOf(weeks, "2026-12-22")).toBe("idle");
  });
});

describe("podpowiedź pod kalendarzem", () => {
  it("liczy dni do kolejnego zamrożenia", () => {
    expect(streakHint(replayStreak(run("2026-12-20", 4), "2026-12-23"))).toContain("3 dni serii");
    expect(streakHint(replayStreak(run("2026-12-18", 6), "2026-12-23"))).toContain("1 dzień serii");
    expect(streakHint(replayStreak(run("2026-12-17", 7), "2026-12-23"))).toContain("7 dni serii");
  });

  it("mówi o pełnym zapasie, uratowanym dniu i braku serii", () => {
    expect(streakHint(replayStreak(run("2026-12-10", 14), "2026-12-23"))).toContain("pełny zapas");
    expect(streakHint(replayStreak(run("2026-12-14", 7), "2026-12-22"))).toContain("uratowało wczorajszy");
    expect(streakHint(replayStreak([], "2026-12-22"))).toContain("Może dziś?");
  });
});
