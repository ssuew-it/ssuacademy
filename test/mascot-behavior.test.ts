import { describe, expect, it } from "vitest";
import {
  BREAK_MS,
  IDLE_MS,
  isIdle,
  isReturnAfterBreak,
  readLastVisit,
  writeLastVisit,
} from "../src/lib/mascot-behavior.ts";

describe("bezczynność maskotki", () => {
  it("nie jest bezczynna tuż przed progiem 45 s", () => {
    expect(isIdle(1000, 1000 + IDLE_MS - 1)).toBe(false);
  });
  it("jest bezczynna dokładnie po 45 s", () => {
    expect(isIdle(1000, 1000 + IDLE_MS)).toBe(true);
  });
});

describe("powrót po przerwie", () => {
  it("pierwsza wizyta (null) nie jest powrotem", () => {
    expect(isReturnAfterBreak(null, 5_000_000)).toBe(false);
  });
  it("dokładnie 12 h to jeszcze nie powrót", () => {
    expect(isReturnAfterBreak(0, BREAK_MS)).toBe(false);
  });
  it("12 h i 1 ms to powrót", () => {
    expect(isReturnAfterBreak(0, BREAK_MS + 1)).toBe(true);
  });
});

describe("zapamiętanie ostatniej wizyty", () => {
  const throwing = {
    getItem() {
      throw new Error("zablokowane");
    },
    setItem() {
      throw new Error("zablokowane");
    },
  };
  it("odczyt z zablokowanego magazynu zwraca null", () => {
    expect(readLastVisit(throwing)).toBeNull();
  });
  it("odczyt z null zwraca null", () => {
    expect(readLastVisit(null)).toBeNull();
  });
  it("śmieciowa wartość zwraca null", () => {
    expect(readLastVisit({ getItem: () => "abc" })).toBeNull();
  });
  it("poprawna wartość jest odczytana", () => {
    expect(readLastVisit({ getItem: () => "1234" })).toBe(1234);
  });
  it("zapis do zablokowanego magazynu nie rzuca", () => {
    expect(() => writeLastVisit(throwing, 1)).not.toThrow();
    expect(() => writeLastVisit(null, 1)).not.toThrow();
  });
});
