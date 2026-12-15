import { describe, expect, it } from "vitest";
import { replayStreak } from "../src/lib/domain/streak.ts";

function days(from: string, n: number): string[] {
  const start = Date.parse(`${from}T00:00:00Z`);
  return Array.from({ length: n }, (_, i) => new Date(start + i * 86_400_000).toISOString().slice(0, 10));
}

describe("seria z zamrożeniami", () => {
  it("brak aktywności = zero wszystkiego", () => {
    expect(replayStreak([], "2026-12-14")).toMatchObject({
      current: 0,
      alive: false,
      freezes: 0,
      longest: 0,
      comebacks: 0,
    });
  });

  it("7 dni z rzędu daje pierwsze zamrożenie", () => {
    expect(replayStreak(days("2026-12-01", 7), "2026-12-07")).toMatchObject({
      current: 7,
      freezes: 1,
      longest: 7,
      alive: true,
      activeToday: true,
    });
  });

  it("6 dni jeszcze nie daje zamrożenia", () => {
    expect(replayStreak(days("2026-12-01", 6), "2026-12-06").freezes).toBe(0);
  });

  it("zapas zamrożeń ma limit 2", () => {
    expect(replayStreak(days("2026-12-01", 21), "2026-12-21")).toMatchObject({ freezes: 2, current: 21 });
  });

  it("jeden opuszczony dzień zużywa zamrożenie, a zamrożony dzień liczy się do serii", () => {
    const s = replayStreak([...days("2026-12-01", 7), "2026-12-09"], "2026-12-09");
    expect(s).toMatchObject({ current: 9, freezes: 0, freezeUsed: true, alive: true });
  });

  it("bez zapasu opuszczony dzień zeruje serię, ale osoba zostaje w grze", () => {
    expect(replayStreak(["2026-12-01", "2026-12-03"], "2026-12-03")).toMatchObject({
      current: 1,
      alive: true,
      freezes: 0,
      freezeUsed: false,
    });
  });

  it("dziś bez aktywności, wczoraj brak: zamrożenie czeka i ratuje serię", () => {
    expect(replayStreak(days("2026-12-01", 7), "2026-12-09")).toMatchObject({
      alive: true,
      freezeUsed: true,
      freezes: 0,
      current: 7,
      activeToday: false,
    });
  });

  it("dziś bez aktywności, wczoraj brak i brak zapasu: seria martwa, najdłuższa zostaje", () => {
    expect(replayStreak(days("2026-12-01", 3), "2026-12-05")).toMatchObject({
      alive: false,
      current: 0,
      longest: 3,
    });
  });

  it("dwa opuszczone dni nie są pokryte jednym zamrożeniem, a zapas zostaje", () => {
    expect(replayStreak(days("2026-12-01", 7), "2026-12-10")).toMatchObject({
      alive: false,
      current: 0,
      freezes: 1,
    });
  });

  it("po długiej przerwie seria zaczyna od 1, zapas i rekord zostają, powrót się liczy", () => {
    expect(replayStreak([...days("2026-12-01", 14), "2026-12-18"], "2026-12-18")).toMatchObject({
      current: 1,
      freezes: 2,
      comebacks: 1,
      longest: 14,
    });
  });

  it("powrót to przerwa co najmniej 3 dni bez aktywności", () => {
    expect(replayStreak(["2026-12-01", "2026-12-04"], "2026-12-04").comebacks).toBe(0);
    expect(replayStreak(["2026-12-01", "2026-12-05"], "2026-12-05").comebacks).toBe(1);
  });

  it("seria przechodzi przez granicę roku", () => {
    expect(replayStreak(["2026-12-30", "2026-12-31", "2027-01-01"], "2027-01-01").current).toBe(3);
  });

  it("ignoruje duplikaty i kolejność wejścia", () => {
    expect(
      replayStreak(["2026-12-14", "2026-12-12", "2026-12-14", "2026-12-13"], "2026-12-14").current,
    ).toBe(3);
  });
});
