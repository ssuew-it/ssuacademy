import { describe, expect, it } from "vitest";
import { withRetry } from "../src/lib/repo/retry.ts";

describe("withRetry", () => {
  it("pierwsza próba się udaje: bez czekania", async () => {
    const waits: number[] = [];
    const res = await withRetry(async () => "ok", [500, 1500], async (ms) => void waits.push(ms));
    expect(res).toEqual({ value: "ok", retries: 0 });
    expect(waits).toEqual([]);
  });

  it("powtarza z rosnącą przerwą aż do skutku i zwraca liczbę powtórek", async () => {
    let calls = 0;
    const waits: number[] = [];
    const res = await withRetry(
      async () => {
        calls++;
        if (calls < 3) throw new Error("invalid_grant");
        return "ok";
      },
      [500, 1500, 3000],
      async (ms) => void waits.push(ms),
    );
    expect(res).toEqual({ value: "ok", retries: 2 });
    expect(waits).toEqual([500, 1500]);
  });

  it("po wyczerpaniu powtórek rzuca ostatni błąd", async () => {
    let calls = 0;
    await expect(
      withRetry(
        async () => {
          calls++;
          throw new Error(`próba ${calls}`);
        },
        [1, 2],
        async () => {},
      ),
    ).rejects.toThrow("próba 3");
    expect(calls).toBe(3);
  });
});
