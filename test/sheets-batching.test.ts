import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { sheets_v4 } from "googleapis";
import { SheetsRepository } from "../src/lib/repo/sheets-repository.ts";
import { TABS, headersOf, type TabKey } from "../src/lib/repo/schema.ts";

const status = (code: number) => Object.assign(new Error(String(code)), { status: code });

/** Arkusz w pamięci. `gate` pozwala zatrzymać odczyt w połowie, `fail` wymusza błąd. */
function sheet(tabs: TabKey[]) {
  const data = new Map<string, string[][]>(tabs.map((t) => [TABS[t].sheet, [headersOf(t)]]));
  const ctl = { fail: null as Error | null, failAppend: [] as Error[], gate: null as Promise<void> | null };
  const rows = (range: string) => {
    const v = data.get(range.replace(/'/g, ""));
    if (!v) throw status(400);
    return v.map((r) => [...r]);
  };
  const read = async <T>(fn: () => T) => {
    if (ctl.fail) throw ctl.fail;
    const out = fn();
    if (ctl.gate) await ctl.gate;
    return out;
  };
  const get = vi.fn((a: { range: string }) => read(() => ({ data: { values: rows(a.range) } })));
  const batchGet = vi.fn((a: { ranges: string[] }) => read(() => ({ data: { valueRanges: a.ranges.map((r) => ({ values: rows(r) })) } })));
  const append = vi.fn(async (a: { range: string; requestBody: { values: string[][] } }) => {
    const err = ctl.failAppend.shift();
    if (err) throw err;
    data.get(a.range.replace(/'/g, ""))!.push(...a.requestBody.values);
  });
  const client = { spreadsheets: { values: { get, batchGet, append } } } as unknown as sheets_v4.Sheets;
  return { repo: new SheetsRepository(client, "s"), get, batchGet, append, ctl, calls: () => get.mock.calls.length + batchGet.mock.calls.length };
}

describe("SheetsRepository: mniej zapytań do Google", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("zakładki czytane razem idą jednym zapytaniem", async () => {
    const f = sheet(["quests", "events", "config"]);
    await Promise.all([f.repo.readAll("quests"), f.repo.readAll("events"), f.repo.readAll("config")]);
    expect(f.calls()).toBe(1);
  });

  it("dwie osoby w tej samej chwili dzielą jeden odczyt, ale nie te same obiekty", async () => {
    const f = sheet(["events"]);
    await f.repo.append("events", { id: "1" });
    const [a, b] = await Promise.all([f.repo.readAll("events"), f.repo.readAll("events")]);
    expect(f.calls()).toBe(1);
    expect(b).toEqual(a);
    expect(b[0]).not.toBe(a[0]);
  });

  it("przy okazji odświeża zakładki używane w ostatniej minucie, a dawno nieużywanych nie", async () => {
    const f = sheet(["quests", "events", "steps"]);
    await f.repo.readAll("steps");
    await vi.advanceTimersByTimeAsync(50_000);
    await f.repo.readAll("events");
    await vi.advanceTimersByTimeAsync(20_000);
    const before = f.calls();
    await f.repo.readAll("quests");
    await f.repo.readAll("events");
    expect(f.calls() - before).toBe(1);
    expect(f.batchGet.mock.lastCall?.[0].ranges).toEqual(["'Questy'", "'Zdarzenia'"]);
  });

  it("brak jednej zakładki nie psuje odczytu pozostałych", async () => {
    const f = sheet(["quests", "events"]);
    const [quests, feedback, events] = await Promise.allSettled([
      f.repo.readAll("quests"), f.repo.readAll("feedback"), f.repo.readAll("events"),
    ]);
    expect([quests.status, feedback.status, events.status]).toEqual(["fulfilled", "rejected", "fulfilled"]);
  });

  it("przekroczony limit nie rozbija paczki na pojedyncze zapytania", async () => {
    const f = sheet(["quests", "events"]);
    f.ctl.fail = status(429);
    const res = await Promise.allSettled([f.repo.readAll("quests"), f.repo.readAll("events")]);
    expect(res.map((r) => r.status)).toEqual(["rejected", "rejected"]);
    expect(f.calls()).toBe(1);
  });

  it("odczyt rozpoczęty przed zapisem nie ukrywa tego zapisu", async () => {
    const f = sheet(["events"]);
    let open = () => {};
    f.ctl.gate = new Promise((r) => (open = r));
    const early = f.repo.readAll("events");
    await vi.advanceTimersByTimeAsync(0);
    await f.repo.append("events", { id: "nowe" });
    const late = f.repo.readAll("events");
    open();
    await early;
    expect((await late).map((e) => e.id)).toEqual(["nowe"]);
    expect((await f.repo.readAll("events")).map((e) => e.id)).toEqual(["nowe"]);
  });

  it("gdy Google odmawia, podaje ostatni odczyt do 2 minut, a potem błąd", async () => {
    const f = sheet(["events"]);
    await f.repo.append("events", { id: "1" });
    await f.repo.readAll("events");
    f.ctl.fail = status(429);
    await vi.advanceTimersByTimeAsync(60_000);
    expect((await f.repo.readAll("events")).map((e) => e.id)).toEqual(["1"]);
    await vi.advanceTimersByTimeAsync(90_000);
    await expect(f.repo.readAll("events")).rejects.toThrow("429");
  });

  it("po własnym zapisie pyta Google, a gdy ten odmawia, podaje kopię z nowym wierszem", async () => {
    const f = sheet(["submissions"]);
    await f.repo.readAll("submissions");
    await f.repo.append("submissions", { id: "moje" });
    const before = f.calls();
    expect((await f.repo.readAll("submissions")).map((s) => s.id)).toEqual(["moje"]);
    expect(f.calls() - before).toBe(1);
    await f.repo.append("submissions", { id: "drugie" });
    f.ctl.fail = status(429);
    expect((await f.repo.readAll("submissions")).map((s) => s.id)).toEqual(["moje", "drugie"]);
  });

  it("zapisy czekające na odnowienie limitu idą potem razem, każdy raz", async () => {
    const f = sheet(["events"]);
    f.ctl.failAppend = [status(429)];
    const all = Promise.all(["1", "2", "3"].map((id) => f.repo.append("events", { id })));
    await vi.advanceTimersByTimeAsync(30_000);
    await all;
    expect(f.append).toHaveBeenCalledTimes(2);
    expect((await f.repo.readAll("events")).map((e) => e.id)).toEqual(["1", "2", "3"]);
  });

  it("gdy limit nie wraca, każdy czekający dostaje błąd, a następny zapis działa", async () => {
    const f = sheet(["events"]);
    f.ctl.failAppend = Array.from({ length: 6 }, () => status(429));
    const lost = Promise.allSettled([f.repo.append("events", { id: "1" }), f.repo.append("events", { id: "2" })]);
    await vi.advanceTimersByTimeAsync(120_000);
    expect((await lost).map((r) => r.status)).toEqual(["rejected", "rejected"]);
    await f.repo.append("events", { id: "3" });
    expect((await f.repo.readAll("events")).map((e) => e.id)).toEqual(["3"]);
  });

  it("zapis odrzucony przez limit jest ponawiany i trafia do arkusza raz", async () => {
    const f = sheet(["events"]);
    f.ctl.failAppend = [status(429), status(429)];
    const done = f.repo.append("events", { id: "1" });
    await vi.advanceTimersByTimeAsync(30_000);
    await done;
    expect(await f.repo.readAll("events")).toHaveLength(1);
    expect(f.append).toHaveBeenCalledTimes(3);
  });

  it("kilka wierszy idzie jednym zapisem", async () => {
    const f = sheet(["events"]);
    await f.repo.append("events", [{ id: "1" }, { id: "2" }]);
    expect(f.append).toHaveBeenCalledTimes(1);
    expect((await f.repo.readAll("events")).map((e) => e.id)).toEqual(["1", "2"]);
  });

  it("innego błędu zapisu nie ponawia, bo wiersz mógł już powstać", async () => {
    const f = sheet(["events"]);
    f.ctl.failAppend = [status(503)];
    await expect(f.repo.append("events", { id: "1" })).rejects.toThrow("503");
    expect(f.append).toHaveBeenCalledTimes(1);
  });
});
