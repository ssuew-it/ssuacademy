import type { sheets_v4 } from "googleapis";
import type { Repository } from "./repository.ts";
import { TABS, type Row, type TabKey } from "./schema.ts";

const CACHE_TTL_MS = 15_000;

// Repozytorium na Google Sheets. Odczyt całej zakładki jednym wywołaniem plus
// krótki cache w pamięci, bo limit API to ok. 60 odczytów/min/użytkownika.
// Zapis to wyłącznie append (atomowy po stronie Google), brak aktualizacji w miejscu.
export class SheetsRepository implements Repository {
  private cache = new Map<TabKey, { at: number; rows: Record<string, string>[] }>();

  private readonly sheets: sheets_v4.Sheets;
  private readonly spreadsheetId: string;

  // Bez "parameter properties", bo skrypty (scripts/*.ts) uruchamia sam Node,
  // który tylko zdejmuje typy i takiej składni nie obsługuje.
  constructor(sheets: sheets_v4.Sheets, spreadsheetId: string) {
    this.sheets = sheets;
    this.spreadsheetId = spreadsheetId;
  }

  async readAll<T extends TabKey>(tab: T): Promise<Row<T>[]> {
    const hit = this.cache.get(tab);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return clone<T>(hit.rows);

    const def = TABS[tab];
    const res = await this.sheets.spreadsheets.values.get({
      spreadsheetId: this.spreadsheetId,
      range: `'${def.sheet}'`,
      valueRenderOption: "FORMATTED_VALUE",
    });
    const [header = [], ...body] = (res.data.values ?? []) as string[][];

    // Mapowanie polski nagłówek -> klucz w kodzie. Kolejność kolumn w arkuszu
    // nie ma znaczenia, liczą się nagłówki.
    const keyByHeader = new Map<string, string>();
    for (const [key, h] of Object.entries(def.columns)) keyByHeader.set(h, key);

    const rows = body
      .filter((cells) => cells.some((c) => c !== ""))
      .map((cells) => {
        const row: Record<string, string> = {};
        for (const key of Object.keys(def.columns)) row[key] = "";
        header.forEach((h, i) => {
          const key = keyByHeader.get(String(h).trim());
          if (key) row[key] = cells[i] ?? "";
        });
        return row;
      });

    this.cache.set(tab, { at: Date.now(), rows });
    return clone<T>(rows);
  }

  async append<T extends TabKey>(tab: T, row: Partial<Row<T>>): Promise<void> {
    const def = TABS[tab];
    const values = Object.keys(def.columns).map(
      (key) => (row as Record<string, string>)[key] ?? "",
    );
    await this.sheets.spreadsheets.values.append({
      spreadsheetId: this.spreadsheetId,
      range: `'${def.sheet}'`,
      valueInputOption: "RAW",
      insertDataOption: "INSERT_ROWS",
      requestBody: { values: [values] },
    });
    this.cache.delete(tab);
  }
}

function clone<T extends TabKey>(rows: Record<string, string>[]): Row<T>[] {
  return rows.map((r) => ({ ...r })) as Row<T>[];
}
