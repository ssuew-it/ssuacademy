import { describe, expect, it } from "vitest";
import { COMMITTEES } from "../src/lib/auth/authorize.ts";
import { rainFor, rainPieces } from "../src/lib/content/quest-rain.ts";

describe("deszcz po oddaniu questa", () => {
  it("w Finansach lecą pieniądze, a w Administracji papiery", () => {
    expect(rainFor("FINANSE")).toEqual(["banknote", "coin"]);
    expect(rainFor("ADMINISTRACJA")).toEqual(["paper", "stamp"]);
  });

  it("każda Komisja ma własny zestaw", () => {
    const sets = COMMITTEES.map((c) => rainFor(c).join());
    expect(new Set(sets).size).toBe(COMMITTEES.length);
    expect(sets).not.toContain("confetti");
  });

  it("nieznana Komisja dostaje zwykłe konfetti", () => {
    expect(rainFor("COŚ")).toEqual(["confetti"]);
  });

  it("kawałki pokrywają całą szerokość i kończą lot w 5 sekund", () => {
    const pieces = rainPieces("FINANSE");
    for (const third of [0, 1, 2]) {
      expect(pieces.some((p) => Math.floor(p.left / 33.4) === third)).toBe(true);
    }
    expect(pieces.every((p) => p.left >= 0 && p.left <= 100 && p.delayMs + p.durationMs <= 5000)).toBe(true);
    expect(new Set(pieces.map((p) => p.shape))).toEqual(new Set(["banknote", "coin"]));
  });
});
