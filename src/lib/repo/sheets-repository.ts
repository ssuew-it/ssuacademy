import type { sheets_v4 } from "googleapis";
import type { EditableTab, Repository } from "./repository.ts";
import { SheetHeaderError, inspectHeader, type HeaderIssue } from "./headers.ts";
import { TABS, headersOf, type Row, type TabKey } from "./schema.ts";

const CACHE_TTL_MS = 15_000;
// Nieudany odczyt (brak zakładki, przekroczony limit API) też pamiętamy chwilę, żeby kolejne
// żądania nie ponawiały lawiny odczytów, która tylko pogłębia przekroczenie limitu.
const FAIL_TTL_MS = 20_000;
const ISSUES_TTL_MS = 60_000;

// Treści edytowane ręcznie. Gdy ktoś zepsuje nagłówki, wolno podać ich ostatnią dobrą wersję.
const CONTENT_TABS: ReadonlySet<TabKey> = new Set<TabKey>([
  "competencies", "quests", "scenarios", "rubrics", "keys", "examples", "knowledgeBank", "modules", "lessons", "steps",
]);
// Członkowie i konfiguracja: kopia tylko w pamięci instancji, bo to dane osobowe i uprawnienia.
// Zakładki, do których pisze aplikacja, nie mają kopii: stary stan ukryłby świeże zgłoszenia.
const MEMORY_ONLY_TABS: ReadonlySet<TabKey> = new Set<TabKey>(["members", "config"]);

type Rows = Record<string, string>[];

/** Trwała kopia ostatniej dobrej wersji treści, wspólna dla instancji serwera. */
export interface SnapshotStore {
  load(tab: TabKey): Promise<Rows | null>;
  save(tab: TabKey, rows: Rows): Promise<void>;
}

// Repozytorium na Google Sheets. Odczyt całej zakładki jednym wywołaniem plus
// krótki cache w pamięci, bo limit API to ok. 60 odczytów/min/użytkownika.
// Zapis to append (atomowy po stronie Google). Wyjątek: update() w Członkach i Konfiguracji.
export class SheetsRepository implements Repository {
  private cache = new Map<TabKey, { at: number; rows: Record<string, string>[] }>();
  private lastGood = new Map<TabKey, { json: string; rows: Rows }>();
  private issues: { at: number; list: HeaderIssue[] } | null = null;
  private failed = new Map<TabKey, { at: number; err: unknown }>();

  private readonly sheets: sheets_v4.Sheets;
  private readonly spreadsheetId: string;
  private readonly snapshots?: SnapshotStore;

  // Bez "parameter properties", bo skrypty (scripts/*.ts) uruchamia sam Node,
  // który tylko zdejmuje typy i takiej składni nie obsługuje.
  constructor(sheets: sheets_v4.Sheets, spreadsheetId: string, snapshots?: SnapshotStore) {
    this.sheets = sheets;
    this.spreadsheetId = spreadsheetId;
    this.snapshots = snapshots;
  }

  async readAll<T extends TabKey>(tab: T): Promise<Row<T>[]> {
    const hit = this.cache.get(tab);
    if (hit && Date.now() - hit.at < CACHE_TTL_MS) return clone<T>(hit.rows);
    const bad = this.failed.get(tab);
    if (bad && Date.now() - bad.at < FAIL_TTL_MS) throw bad.err;

    const def = TABS[tab];
    let res;
    try {
      res = await this.sheets.spreadsheets.values.get({
        spreadsheetId: this.spreadsheetId,
        range: `'${def.sheet}'`,
        valueRenderOption: "FORMATTED_VALUE",
      });
    } catch (err) {
      this.failed.set(tab, { at: Date.now(), err });
      throw err;
    }
    this.failed.delete(tab);
    const [header = [], ...body] = (res.data.values ?? []) as string[][];

    const rows = await this.mapRows(tab, header, body);
    this.cache.set(tab, { at: Date.now(), rows });
    return clone<T>(rows);
  }

  // Mapowanie polski nagłówek -> klucz w kodzie. Pusta zakładka to po prostu brak wierszy.
  private async mapRows(tab: TabKey, header: string[], body: string[][]): Promise<Rows> {
    if (!header.length && !body.length) return [];
    const { indexByKey, repaired, missing } = inspectHeader(tab, header);
    const { sheet } = TABS[tab];

    if (missing.length) {
      const err = new SheetHeaderError(sheet, missing);
      const good = await this.loadGood(tab);
      if (good) {
        console.error("[arkusz] podaję ostatnią dobrą wersję.", err.message);
        return good;
      }
      this.failed.set(tab, { at: Date.now(), err });
      throw err;
    }
    if (repaired.length) {
      console.error(`[arkusz] ${sheet}: nagłówki rozpoznane po pozycji:`, repaired.map((r) => r.header).join(", "));
    }

    const rows = body
      .filter((cells) => cells.some((c) => c !== ""))
      .map((cells) => Object.fromEntries(Object.keys(TABS[tab].columns).map((key) => [key, cells[indexByKey[key]] ?? ""])));
    if (!repaired.length) await this.saveGood(tab, rows);
    return rows;
  }

  private async loadGood(tab: TabKey): Promise<Rows | null> {
    const local = this.lastGood.get(tab);
    if (local) return local.rows;
    if (!CONTENT_TABS.has(tab) || !this.snapshots) return null;
    try {
      return await this.snapshots.load(tab);
    } catch (err) {
      console.error("[arkusz] nie udało się odczytać kopii zakładki", tab, err);
      return null;
    }
  }

  private async saveGood(tab: TabKey, rows: Rows): Promise<void> {
    if (!CONTENT_TABS.has(tab) && !MEMORY_ONLY_TABS.has(tab)) return;
    const json = JSON.stringify(rows);
    if (this.lastGood.get(tab)?.json === json) return;
    this.lastGood.set(tab, { json, rows });
    if (!CONTENT_TABS.has(tab) || !this.snapshots) return;
    try {
      await this.snapshots.save(tab, rows);
    } catch (err) {
      console.error("[arkusz] nie udało się zapisać kopii zakładki", tab, err);
    }
  }

  /** Problemy z nagłówkami we wszystkich zakładkach, dla administratora. Dwa odczyty, potem minuta pamięci. */
  async headerIssues(): Promise<HeaderIssue[]> {
    if (this.issues && Date.now() - this.issues.at < ISSUES_TTL_MS) return this.issues.list;
    const meta = await this.sheets.spreadsheets.get({
      spreadsheetId: this.spreadsheetId,
      fields: "sheets.properties.title",
    });
    const titles = new Set(meta.data.sheets?.map((s) => s.properties?.title));
    const tabs = (Object.keys(TABS) as TabKey[]).filter((t) => titles.has(TABS[t].sheet));
    const list: HeaderIssue[] = [];
    if (tabs.length) {
      const res = await this.sheets.spreadsheets.values.batchGet({
        spreadsheetId: this.spreadsheetId,
        ranges: tabs.map((t) => `'${TABS[t].sheet}'!1:1`),
      });
      tabs.forEach((tab, i) => {
        const { sheet } = TABS[tab];
        const check = inspectHeader(tab, (res.data.valueRanges?.[i]?.values?.[0] ?? []) as string[]);
        for (const r of check.repaired) {
          // Żadna zakładka nie ma więcej niż 26 kolumn, więc wystarczy jedna litera.
          const cell = `${String.fromCharCode(65 + r.index)}1`;
          list.push({ sheet, kind: "overwritten", header: r.header, found: r.found, cell });
        }
        for (const header of check.missing) list.push({ sheet, kind: "missing", header });
        const appOnly = !CONTENT_TABS.has(tab) && !MEMORY_ONLY_TABS.has(tab);
        if (appOnly && !check.inOrder) list.push({ sheet, kind: "order" });
      });
    }
    this.issues = { at: Date.now(), list };
    return list;
  }

  // Idempotentne i oszczędne: jedno get metadanych, jeden batchUpdate dla brakujących zakładek,
  // jeden batchGet nagłówków istniejących. Nagłówki wpisuje tylko do pustego pierwszego wiersza.
  async ensureTabs(tabs: TabKey[]): Promise<Partial<Record<TabKey, "created" | "headers" | "exists">>> {
    const meta = await this.sheets.spreadsheets.get({
      spreadsheetId: this.spreadsheetId,
      fields: "sheets.properties.title",
    });
    const titles = new Set(meta.data.sheets?.map((s) => s.properties?.title));
    const missing = tabs.filter((t) => !titles.has(TABS[t].sheet));
    const out: Partial<Record<TabKey, "created" | "headers" | "exists">> = {};

    if (missing.length) {
      await this.sheets.spreadsheets.batchUpdate({
        spreadsheetId: this.spreadsheetId,
        requestBody: {
          requests: missing.map((t) => ({
            addSheet: { properties: { title: TABS[t].sheet, gridProperties: { frozenRowCount: 1 } } },
          })),
        },
      });
      for (const t of missing) out[t] = "created";
    }

    const existing = tabs.filter((t) => titles.has(TABS[t].sheet));
    const needHeaders: TabKey[] = [...missing];
    if (existing.length) {
      const res = await this.sheets.spreadsheets.values.batchGet({
        spreadsheetId: this.spreadsheetId,
        ranges: existing.map((t) => `'${TABS[t].sheet}'!1:1`),
      });
      existing.forEach((t, i) => {
        if (res.data.valueRanges?.[i]?.values?.[0]?.length) out[t] = "exists";
        else {
          out[t] = "headers";
          needHeaders.push(t);
        }
      });
    }

    if (needHeaders.length) {
      await this.sheets.spreadsheets.values.batchUpdate({
        spreadsheetId: this.spreadsheetId,
        requestBody: {
          valueInputOption: "RAW",
          data: needHeaders.map((t) => ({ range: `'${TABS[t].sheet}'!1:1`, values: [headersOf(t)] })),
        },
      });
    }
    for (const t of tabs) {
      this.cache.delete(t);
      this.failed.delete(t);
    }
    return out;
  }

  async append<T extends TabKey>(tab: T, row: Partial<Row<T>>): Promise<void> {
    const def = TABS[tab];
    const cells = row as Record<string, string>;
    let values = Object.keys(def.columns).map((key) => cells[key] ?? "");
    // Członków i konfigurację ludzie edytują ręcznie i mogą przestawić kolumny, więc tu
    // trzymamy się nagłówków z arkusza. Pozostałe zakładki pilnuje ostrzeżenie o kolejności.
    if (MEMORY_ONLY_TABS.has(tab)) {
      const { header, indexByKey } = await this.fetchForWrite(tab);
      values = Array.from({ length: header.length }, () => "");
      for (const [key, i] of Object.entries(indexByKey)) values[i] = cells[key] ?? "";
    }
    await this.sheets.spreadsheets.values.append({
      spreadsheetId: this.spreadsheetId,
      range: `'${def.sheet}'`,
      valueInputOption: "RAW",
      insertDataOption: "INSERT_ROWS",
      requestBody: { values: [values] },
    });
    this.cache.delete(tab);
  }

  // Numer wiersza bierzemy ze świeżego odczytu, a zapisujemy tylko zmienione komórki, żeby nie
  // cofnąć cudzej poprawki w sąsiedniej kolumnie. Zostaje krótkie okno między odczytem a zapisem,
  // w którym ktoś mógłby posortować arkusz; przy kilku edycjach dziennie to akceptujemy.
  async update<T extends EditableTab>(tab: T, match: (row: Row<T>) => boolean, patch: Partial<Row<T>>): Promise<number> {
    const { indexByKey, body } = await this.fetchForWrite(tab);
    // Kolumna opcjonalna, której nie ma w arkuszu: lepszy błąd niż zapis pod zły adres.
    const columns: Record<string, string> = TABS[tab].columns;
    const absent = Object.keys(patch).filter((key) => indexByKey[key] === undefined);
    if (absent.length) throw new SheetHeaderError(TABS[tab].sheet, absent.map((key) => columns[key]));
    const data: { range: string; values: string[][] }[] = [];
    let hits = 0;
    body.forEach((cells, i) => {
      if (!cells.some((c) => c !== "")) return;
      const row = Object.fromEntries(Object.entries(indexByKey).map(([key, col]) => [key, cells[col] ?? ""]));
      if (!match(row as Row<T>)) return;
      hits++;
      for (const [key, value] of Object.entries(patch as Record<string, string>)) {
        if (row[key] === value) continue;
        // Żadna zakładka nie ma więcej niż 26 kolumn, więc wystarczy jedna litera.
        const cell = `${String.fromCharCode(65 + indexByKey[key])}${i + 2}`;
        data.push({ range: `'${TABS[tab].sheet}'!${cell}`, values: [[value]] });
      }
    });
    if (data.length) {
      await this.sheets.spreadsheets.values.batchUpdate({
        spreadsheetId: this.spreadsheetId,
        requestBody: { valueInputOption: "RAW", data },
      });
    }
    this.cache.delete(tab);
    return hits;
  }

  /** Świeży odczyt przed zapisem. Przy brakującej kolumnie przerywa, zamiast zgadywać, gdzie pisać. */
  private async fetchForWrite(tab: TabKey) {
    const res = await this.sheets.spreadsheets.values.get({
      spreadsheetId: this.spreadsheetId,
      range: `'${TABS[tab].sheet}'`,
      valueRenderOption: "FORMATTED_VALUE",
    });
    const [header = [], ...body] = (res.data.values ?? []) as string[][];
    const { indexByKey, missing } = inspectHeader(tab, header);
    if (missing.length) throw new SheetHeaderError(TABS[tab].sheet, missing);
    return { header, body, indexByKey };
  }
}

function clone<T extends TabKey>(rows: Record<string, string>[]): Row<T>[] {
  return rows.map((r) => ({ ...r })) as Row<T>[];
}
