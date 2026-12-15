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
