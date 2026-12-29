import { describe, expect, it, vi } from "vitest";
import type { sheets_v4 } from "googleapis";
import { SheetsRepository } from "../src/lib/repo/sheets-repository.ts";

function fakeSheets(opts: { titles: string[]; header1?: Record<string, string[] | undefined>; getFails?: boolean }) {
  const valuesGet = vi.fn(async () => {
    if (opts.getFails) throw new Error("429");
    return { data: { values: [["id"]] } };
  });
  const sheetsGet = vi.fn(async () => ({ data: { sheets: opts.titles.map((title) => ({ properties: { title } })) } }));
  const batchUpdate = vi.fn(async () => ({}));
  const batchGet = vi.fn(async (args: { ranges: string[] }) => ({
    data: { valueRanges: args.ranges.map((r) => ({ values: opts.header1?.[r] ? [opts.header1[r]] : undefined })) },
  }));
  const valuesBatchUpdate = vi.fn(async () => ({}));
  const client = {
    spreadsheets: {
      get: sheetsGet,
      batchUpdate,
      values: { get: valuesGet, batchGet, batchUpdate: valuesBatchUpdate, append: vi.fn() },
    },
  } as unknown as sheets_v4.Sheets;
  return { client, valuesGet, sheetsGet, batchUpdate, batchGet, valuesBatchUpdate };
}

describe("SheetsRepository: limit odczytów", () => {
  it("nieudany odczyt jest pamiętany, kolejne żądania go nie ponawiają", async () => {
    const f = fakeSheets({ titles: [], getFails: true });
    const repo = new SheetsRepository(f.client, "sheet");
    await expect(repo.readAll("modules")).rejects.toThrow("429");
    await expect(repo.readAll("modules")).rejects.toThrow("429");
    expect(f.valuesGet).toHaveBeenCalledTimes(1);
  });

  it("ensureTabs: jedno get, jeden batchUpdate i jeden batchGet dla trzech zakładek", async () => {
    const f = fakeSheets({ titles: ["Kroki"], header1: { "'Kroki'!1:1": ["lekcja_id"] } });
    const repo = new SheetsRepository(f.client, "sheet");
    const res = await repo.ensureTabs(["modules", "lessons", "steps"]);
    expect(res).toEqual({ modules: "created", lessons: "created", steps: "exists" });
    expect(f.sheetsGet).toHaveBeenCalledTimes(1);
    expect(f.batchUpdate).toHaveBeenCalledTimes(1);
    expect(f.batchGet).toHaveBeenCalledTimes(1);
    expect(f.valuesBatchUpdate).toHaveBeenCalledTimes(1);
  });

  it("ensureTabs: istniejąca zakładka bez nagłówków dostaje nagłówki", async () => {
    const f = fakeSheets({ titles: ["Kroki"], header1: {} });
    const repo = new SheetsRepository(f.client, "sheet");
    expect((await repo.ensureTabs(["steps"])).steps).toBe("headers");
    expect(f.batchUpdate).not.toHaveBeenCalled();
  });
});

describe("SheetsRepository: zmiana wiersza w miejscu", () => {
  function sheetWith(values: string[][]) {
    const get = vi.fn(async () => ({ data: { values } }));
    const batchUpdate = vi.fn(async (args: { requestBody: { valueInputOption: string; data: { range: string; values: string[][] }[] } }) => args);
    const append = vi.fn(async (args: { requestBody: { values: string[][] } }) => args);
    const client = { spreadsheets: { values: { get, batchUpdate, append } } } as unknown as sheets_v4.Sheets;
    return { repo: new SheetsRepository(client, "sheet"), get, batchUpdate, append };
  }
  const HEADER = ["email", "imię_nazwisko", "komisja", "rola", "ścieżka", "semestr_dołączenia", "aktywny"];
  const a = ["a@x.pl", "A", "HR", "UCZESTNIK", "", "", "TRUE"];
  const b = ["b@x.pl", "B", "HR", "UCZESTNIK", "", "", "TRUE"];

  it("zapisuje tylko zmienione komórki właściwego wiersza, mimo pustych wierszy po drodze", async () => {
    const f = sheetWith([HEADER, a, [], b]);
    expect(await f.repo.update("members", (m) => m.email === "b@x.pl", { active: "FALSE", committee: "HR" })).toBe(1);
    expect(f.batchUpdate.mock.calls[0][0].requestBody).toEqual({
      valueInputOption: "RAW",
      data: [{ range: "'Członkowie'!G4", values: [["FALSE"]] }],
    });
  });

  it("czyta arkusz na świeżo, a po zapisie nie podaje starej kopii", async () => {
    const f = sheetWith([HEADER, a]);
    await f.repo.readAll("members");
    await f.repo.update("members", () => true, { active: "FALSE" });
    await f.repo.readAll("members");
    expect(f.get).toHaveBeenCalledTimes(3);
  });

  it("brak dopasowania niczego nie zapisuje", async () => {
    const f = sheetWith([HEADER, a]);
    expect(await f.repo.update("members", () => false, { active: "FALSE" })).toBe(0);
    expect(f.batchUpdate).not.toHaveBeenCalled();
  });

  it("nie zapisuje do zakładki z brakującą kolumną", async () => {
    const f = sheetWith([["email", "rola"], ["a@x.pl", "UCZESTNIK"]]);
    await expect(f.repo.update("members", () => true, { active: "FALSE" })).rejects.toThrow(/brakuje kolumn/);
    expect(f.batchUpdate).not.toHaveBeenCalled();
  });

  it("brak kolumny opcjonalnej w arkuszu: zapis do niej przerywa, a reszta działa", async () => {
    const f = sheetWith([["semestr", "deadline", "superadmini", "root_folder_id", "wersja_klauzuli"], ["S", "", "", "", "v1"]]);
    await expect(f.repo.update("config", () => true, { trialStart: "2027-03-30" })).rejects.toThrow("brakuje kolumn start_świeżątka");
    expect(f.batchUpdate).not.toHaveBeenCalled();
    expect(await f.repo.update("config", () => true, { deadline: "2027-03-07" })).toBe(1);
  });

  it("dopisuje członka według nagłówków, gdy ktoś przestawił kolumny", async () => {
    const f = sheetWith([[...HEADER].reverse()]);
    await f.repo.append("members", { email: "c@x.pl", active: "TRUE" });
    expect(f.append.mock.calls[0][0].requestBody.values).toEqual([["TRUE", "", "", "", "", "", "c@x.pl"]]);
  });
});
