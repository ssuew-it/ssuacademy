import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import {
  addPendingPoints,
  clearPendingPoints,
  countStart,
  FLIGHT_MS,
  COUNT_MS,
  peekPendingPoints,
  popupDelay,
  starDelays,
  takeFlight,
} from "@/lib/points-flight";

describe("punkty wlatujące do licznika", () => {
  beforeEach(clearPendingPoints);

  it("sumuje punkty z kilku lekcji, zanim pojawi się licznik", () => {
    addPendingPoints(10);
    addPendingPoints(15);
    expect(peekPendingPoints()).toBe(25);
    expect(peekPendingPoints()).toBe(25); // odczyt nie zeruje
    clearPendingPoints();
    expect(peekPendingPoints()).toBe(0);
  });

  it("pomija powtórki bez punktów i błędne wartości", () => {
    addPendingPoints(0);
    addPendingPoints(-5);
    addPendingPoints(Number.NaN);
    expect(peekPendingPoints()).toBe(0);
  });

  it("licznik startuje od wartości sprzed questa i nie schodzi poniżej zera", () => {
    expect(countStart(120, 50)).toBe(70);
    expect(countStart(30, 50)).toBe(0);
    expect(countStart(120, 0)).toBe(120);
  });

  it("bez zdobytych punktów nic nie leci i nic nie czeka", () => {
    expect(starDelays(0)).toEqual([]);
    expect(takeFlight(1000)).toBeNull();
    expect(popupDelay(1000)).toBe(0);
  });

  it("gwiazdek jest od 3 do 7 i wszystkie dolatują przed końcem animacji", () => {
    expect(starDelays(5)).toHaveLength(3);
    expect(starDelays(50)).toHaveLength(5);
    expect(starDelays(500)).toHaveLength(7);
    expect(Math.max(...starDelays(500)) + FLIGHT_MS).toBeLessThanOrEqual(FLIGHT_MS + COUNT_MS);
  });

  it("lot zabiera punkty raz, więc powrót na stronę go nie powtarza", () => {
    addPendingPoints(25);
    expect(takeFlight(1000)).toEqual({ gained: 25, landsAt: 1000 + FLIGHT_MS, endsAt: 1000 + FLIGHT_MS + COUNT_MS });
    expect(takeFlight(1100)).toBeNull();
  });

  it("okno odznaki czeka na koniec lotu, a później już nie", () => {
    addPendingPoints(25);
    expect(popupDelay(0)).toBe(FLIGHT_MS + COUNT_MS);
    takeFlight(0);
    expect(popupDelay(100)).toBe(FLIGHT_MS + COUNT_MS - 100);
    expect(popupDelay(2000)).toBe(COUNT_MS); // dane doszły późno, licznik dopiero rusza
    expect(popupDelay(60_000)).toBe(0);
  });

  it("czas lotu w CSS zgadza się z kodem", () => {
    const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
    expect(css).toContain(`animation: points-fly ${FLIGHT_MS}ms`);
  });
});
