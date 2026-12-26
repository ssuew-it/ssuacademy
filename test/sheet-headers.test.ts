import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { sheets_v4 } from "googleapis";
import { SheetHeaderError, inspectHeader } from "../src/lib/repo/headers.ts";
import { SheetsRepository, type SnapshotStore } from "../src/lib/repo/sheets-repository.ts";
import { headersOf, type TabKey } from "../src/lib/repo/schema.ts";

const without = (tab: TabKey, name: string) => headersOf(tab).filter((h) => h !== name);
const replaced = (tab: TabKey, name: string, by: string) => headersOf(tab).map((h) => (h === name ? by : h));

describe("inspectHeader", () => {
  it("poprawny nagłówek: brak uwag, także przy innej kolejności i dodatkowej kolumnie", () => {
    const r = inspectHeader("quests", [...headersOf("quests")].reverse().concat("moje notatki"));
    expect(r.repaired).toEqual([]);
    expect(r.missing).toEqual([]);
    expect(r.indexByKey.id).toBe(headersOf("quests").length - 1);
  });

  it("nadpisany nagłówek przy reszcie na swoich miejscach: kolumna rozpoznana po pozycji", () => {
    const r = inspectHeader("quests", replaced("quests", "id", "A1:K40"));
    expect(r.indexByKey.id).toBe(0);
    expect(r.repaired).toEqual([{ header: "id", found: "A1:K40", index: 0 }]);
    expect(r.missing).toEqual([]);
  });

  it("nagłówek nadpisany nazwą sąsiedniej kolumny też jest rozpoznany po pozycji", () => {
    const r = inspectHeader("quests", replaced("quests", "komisja", "id"));
    expect(r.indexByKey).toMatchObject({ id: 0, committee: 1 });
    expect(r.repaired).toEqual([{ header: "komisja", found: "id", index: 1 }]);
  });

  it("usunięta kolumna: reszta się przesunęła, więc nic nie zgadujemy", () => {
    const r = inspectHeader("quests", without("quests", "komisja"));
    expect(r.repaired).toEqual([]);
    expect(r.missing).toEqual(["komisja"]);
  });

  it("usunięty cały wiersz nagłówków: brakuje wszystkiego", () => {
    const r = inspectHeader("rubrics", ["P-A", "K1", "Hook", "1", "opis", "1"]);
    expect(r.repaired).toEqual([]);
    expect(r.missing).toEqual(headersOf("rubrics"));
  });
});

function setup(opts: { store?: SnapshotStore } = {}) {
  const sheet: Record<string, string[][]> = {};
  const get = vi.fn(async ({ range }: { range: string }) => ({ data: { values: sheet[range.replaceAll("'", "")] } }));
  const client = {
    spreadsheets: {
      get: async () => ({ data: { sheets: Object.keys(sheet).map((title) => ({ properties: { title } })) } }),
      values: {
        get,
        batchGet: async ({ ranges }: { ranges: string[] }) => ({
          data: { valueRanges: ranges.map((r) => ({ values: sheet[r.split("'")[1]].slice(0, 1) })) },
        }),
      },
    },
  } as unknown as sheets_v4.Sheets;
  return { sheet, open: () => new SheetsRepository(client, "sheet", opts.store) };
}

function memoryStore(): SnapshotStore {
  const m = new Map<string, Record<string, string>[]>();
  return { load: async (tab) => m.get(tab) ?? null, save: async (tab, rows) => void m.set(tab, rows) };
}

const rubricRow = ["P-A", "K1", "Hook", "1", "opis", "1"];

describe("SheetsRepository: zepsute nagłówki", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("nadpisany nagłówek: świeże dane czytają się dalej", async () => {
    const s = setup();
    s.sheet["Rubryki"] = [replaced("rubrics", "quest_id", "ups"), rubricRow];
    expect((await s.open().readAll("rubrics"))[0].questId).toBe("P-A");
  });

  it("usunięta kolumna w treściach: ostatnia dobra wersja, także po starcie nowej instancji", async () => {
    const s = setup({ store: memoryStore() });
    s.sheet["Rubryki"] = [headersOf("rubrics"), rubricRow];
    const good = await s.open().readAll("rubrics");
    s.sheet["Rubryki"] = [without("rubrics", "kryterium"), ["P-A", "K1", "1", "opis", "1"]];
    expect(await s.open().readAll("rubrics")).toEqual(good);
  });

  it("naprawiony arkusz wraca do gry po wygaśnięciu pamięci", async () => {
    const s = setup({ store: memoryStore() });
    const repo = s.open();
    s.sheet["Rubryki"] = [headersOf("rubrics"), rubricRow];
    await repo.readAll("rubrics");
    s.sheet["Rubryki"] = [without("rubrics", "kryterium"), []];
    vi.advanceTimersByTime(60_000);
    await repo.readAll("rubrics");
    s.sheet["Rubryki"] = [headersOf("rubrics"), ["P-B", ...rubricRow.slice(1)]];
    vi.advanceTimersByTime(60_000);
    expect((await repo.readAll("rubrics"))[0].questId).toBe("P-B");
  });

  it("brak dobrej wersji: czytelny błąd zamiast pustych pól", async () => {
    const s = setup({ store: memoryStore() });
    s.sheet["Rubryki"] = [without("rubrics", "kryterium"), ["P-A", "K1", "1", "opis", "1"]];
    await expect(s.open().readAll("rubrics")).rejects.toThrow(SheetHeaderError);
  });

  it("zgłoszenia nigdy nie są podawane ze starej kopii", async () => {
    const store = memoryStore();
    const s = setup({ store });
    const repo = s.open();
    s.sheet["Zgłoszenia"] = [headersOf("submissions"), ["1", "a@b"]];
    await repo.readAll("submissions");
    expect(await store.load("submissions")).toBeNull();
    s.sheet["Zgłoszenia"] = [without("submissions", "email"), ["1"]];
    vi.advanceTimersByTime(60_000);
    await expect(repo.readAll("submissions")).rejects.toThrow(SheetHeaderError);
  });

  it("lista członków nie trafia do trwałej kopii, bo to dane osobowe", async () => {
    const store = memoryStore();
    const s = setup({ store });
    s.sheet["Członkowie"] = [headersOf("members"), ["a@b"]];
    await s.open().readAll("members");
    expect(await store.load("members")).toBeNull();
  });

  it("awaria trwałej kopii nie blokuje odczytu", async () => {
    const boom = async () => {
      throw new Error("cache padł");
    };
    const s = setup({ store: { load: boom, save: boom } });
    s.sheet["Rubryki"] = [headersOf("rubrics"), rubricRow];
    expect(await s.open().readAll("rubrics")).toHaveLength(1);
  });

  it("headerIssues: opisuje nadpisany nagłówek, brakującą kolumnę i złą kolejność w zakładce do zapisu", async () => {
    const s = setup();
    s.sheet["Questy"] = [replaced("quests", "id", "A1:K40")];
    s.sheet["Rubryki"] = [without("rubrics", "kryterium")];
    s.sheet["Odznaki"] = [["odznaka_id", "email", "pokazano_at"]];
    s.sheet["Kompetencje"] = [[...headersOf("competencies")].reverse()];
    s.sheet["Notatki Alicji"] = [["cokolwiek"]];
    expect(await s.open().headerIssues()).toEqual([
      { sheet: "Questy", kind: "overwritten", header: "id", found: "A1:K40", cell: "A1" },
      { sheet: "Rubryki", kind: "missing", header: "kryterium" },
      { sheet: "Odznaki", kind: "order" },
    ]);
  });
});
