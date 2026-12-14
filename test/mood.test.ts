import { describe, expect, it } from "vitest";
import { MOOD_COLORS, SKY_SHAPE_COLORS, SKY_SHAPE_OPACITY, blend, contrastRatio, moodForHour, type Mood } from "../src/lib/mood.ts";

describe("nastrój pory dnia", () => {
  it.each([
    [0, "wieczor"],
    [4, "wieczor"],
    [5, "poranek"],
    [10, "poranek"],
    [11, "poludnie"],
    [16, "poludnie"],
    [17, "wieczor"],
    [23, "wieczor"],
    [24, "wieczor"],
    [29, "poranek"],
  ] as const)("godzina %i to %s", (hour, mood) => {
    expect(moodForHour(hour)).toBe(mood);
  });
});

describe("kontrast", () => {
  it("czerń na bieli to 21:1", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 0);
  });

  const moods = Object.keys(MOOD_COLORS) as Mood[];
  it.each(moods)("tekst na tle nastroju %s ma min. 4,5:1 na obu krańcach gradientu", (mood) => {
    for (const bg of [MOOD_COLORS[mood].from, MOOD_COLORS[mood].to]) {
      expect(contrastRatio("#12263b", bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio("#55657a", bg)).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("kontrast tekstu na kształtach nieba", () => {
  const moods = Object.keys(MOOD_COLORS) as Mood[];
  it.each(moods)("tekst na kształcie nad nastrojem %s ma min. 4,5:1", (mood) => {
    for (const bg of [MOOD_COLORS[mood].from, MOOD_COLORS[mood].to]) {
      for (const shape of SKY_SHAPE_COLORS) {
        const under = blend(shape, bg, SKY_SHAPE_OPACITY);
        expect(contrastRatio("#12263b", under)).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio("#55657a", under)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
