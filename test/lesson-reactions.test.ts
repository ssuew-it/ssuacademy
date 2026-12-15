import { describe, expect, it } from "vitest";
import { introFor, reactionFor } from "../src/lib/domain/lesson-reactions.ts";

describe("reactionFor", () => {
  it("błąd to wsparcie, nigdy kara", () => {
    const r = reactionFor({ good: false, run: 0, n: 1 });
    expect(r.pose).toBe("wspiera");
    expect(r.text.length).toBeGreaterThan(0);
  });
  it("seria dobrych odpowiedzi daje olśnienie z liczbą", () => {
    expect(reactionFor({ good: true, run: 3, n: 0 })).toMatchObject({ pose: "olsnienie" });
    expect(reactionFor({ good: true, run: 5, n: 0 }).text).toContain("5");
  });
  it("pojedyncza dobra odpowiedź to świętowanie, warianty się rotują", () => {
    const a = reactionFor({ good: true, run: 1, n: 0 });
    const b = reactionFor({ good: true, run: 1, n: 1 });
    expect(a.pose).toBe("swietuje");
    expect(a.text).not.toBe(b.text);
  });
  it("scenariusz bez klucza to zamyślenie", () => {
    expect(reactionFor({ good: null, run: 0, n: 0 }).pose).toBe("mysli");
  });
  it("ujemny numer nie psuje rotacji", () => {
    expect(() => reactionFor({ good: false, run: 0, n: -3 })).not.toThrow();
  });
});

describe("introFor", () => {
  it("ostatni krok zapowiada punkty, pierwsza karta zaprasza", () => {
    expect(introFor({ kind: "choice", index: 2, total: 3 }).text).toContain("Ostatni");
    expect(introFor({ kind: "card", index: 0, total: 3 }).text).toContain("Zaczynamy");
  });
  it("jedyny krok nie jest 'ostatnim'", () => {
    expect(introFor({ kind: "card", index: 0, total: 1 }).text).toContain("Zaczynamy");
  });
});
