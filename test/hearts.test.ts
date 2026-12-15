import { describe, expect, it } from "vitest";
import { HEART_REGEN_MS, MAX_HEARTS, heartsAt, whenText } from "../src/lib/domain/hearts.ts";

const T0 = new Date("2026-12-15T08:00:00Z");
const at = (ms: number) => new Date(T0.getTime() + ms);
const iso = (ms: number) => at(ms).toISOString();
const H = HEART_REGEN_MS;

describe("heartsAt", () => {
  it("bez ukończeń pełny zapas i brak odliczania", () => {
    expect(heartsAt([], T0)).toEqual({ hearts: MAX_HEARTS, max: MAX_HEARTS, nextAt: null });
  });

  it("ukończenie schodzi z pełnego zapasu i uruchamia odliczanie", () => {
    const s = heartsAt([iso(0)], at(60_000));
    expect(s.hearts).toBe(2);
    expect(s.nextAt).toBe(iso(H));
  });

  it("trzy lekcje pod rząd opróżniają zapas, kolejna nie schodzi poniżej zera", () => {
    const s = heartsAt([iso(0), iso(1000), iso(2000), iso(3000)], at(4000));
    expect(s.hearts).toBe(0);
    expect(s.nextAt).toBe(iso(H));
  });

  it("serduszka wracają co 8 h, a pełny zapas kasuje odliczanie", () => {
    const spent = [iso(0), iso(1000), iso(2000)];
    expect(heartsAt(spent, at(H)).hearts).toBe(1);
    expect(heartsAt(spent, at(2 * H)).hearts).toBe(2);
    const full = heartsAt(spent, at(3 * H + 5000));
    expect(full).toMatchObject({ hearts: 3, nextAt: null });
  });

  it("odliczanie nie resetuje się przy kolejnym wydaniu", () => {
    // Zapas 0 o t=2000, wraca 1 o t=H, wydane od razu, kolejne serce nadal o 2H (nie o H + H z resetem).
    const s = heartsAt([iso(0), iso(1000), iso(2000), iso(H + 10)], at(H + 20));
    expect(s.hearts).toBe(0);
    expect(s.nextAt).toBe(iso(2 * H));
  });

  it("kolejność wejściowa nie ma znaczenia, śmieciowe daty są pomijane", () => {
    expect(heartsAt([iso(2000), "nie-data", iso(0)], at(3000)).hearts).toBe(1);
  });
});

describe("whenText", () => {
  it("dziś i jutro w czasie warszawskim", () => {
    const now = new Date("2026-12-15T08:00:00Z");
    expect(whenText("2026-12-15T17:30:00Z", now)).toBe("dziś o 18:30");
    expect(whenText("2026-12-16T05:15:00Z", now)).toBe("jutro o 06:15");
  });
});
