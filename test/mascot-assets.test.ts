import { existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { POSE_IDS, loopSrc, staticSrc } from "../src/lib/mascot-assets.ts";

describe("zasoby maskotki", () => {
  it("zna sześć póz Nastukana", () => {
    expect([...POSE_IDS].sort()).toEqual(["mysli", "olsnienie", "spi", "swietuje", "wita", "wspiera"]);
  });

  it("ścieżki wskazują na public/mascot", () => {
    expect(staticSrc("wita")).toBe("/mascot/wita.webp");
    expect(loopSrc("wita")).toBe("/mascot/loops/wita.webp");
  });

  it("każda poza ma plik statyczny i pętlę, a pętla nie jest ogromna", () => {
    for (const pose of POSE_IDS) {
      const still = `public${staticSrc(pose)}`;
      const loop = `public${loopSrc(pose)}`;
      expect(existsSync(still), still).toBe(true);
      expect(existsSync(loop), loop).toBe(true);
      expect(statSync(loop).size, loop).toBeLessThan(500 * 1024);
    }
  });
});
