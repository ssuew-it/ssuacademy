import type { sheets_v4 } from "googleapis";
import type { EditableTab, Repository } from "./repository.ts";
import { SheetHeaderError, inspectHeader, type HeaderIssue } from "./headers.ts";
import { withRetry } from "./retry.ts";
import { TABS, headersOf, type Row, type TabKey } from "./schema.ts";

const CACHE_TTL_MS = 15_000;
// Nieudany odczyt (brak zakładki, przekroczony limit API) też pamiętamy chwilę, żeby kolejne
// żądania nie ponawiały lawiny odczytów, która tylko pogłębia przekroczenie limitu.
const FAIL_TTL_MS = 20_000;
const ISSUES_TTL_MS = 60_000;
// Gdy Google odmawia (limit, awaria), lepiej pokazać stan sprzed chwili niż ekran błędu.
const STALE_MAX_MS = 120_000;
// Zakładki czytane w ostatniej minucie odświeżamy razem przy każdym zapytaniu, bo kosztuje tyle samo.
const HOT_MS = 60_000;
const REFRESH_AFTER_MS = 5_000;
// Limit odnawia się co minutę, a odrzucony zapis na pewno nie powstał, więc można go powtórzyć.
const APPEND_RETRY_MS = [2_000, 5_000, 10_000, 20_000, 25_000];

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

type WriteJob = { rows: Rows; resolve: () => void; reject: (err: unknown) => void };
type Pending = { promise: Promise<Rows>; resolve: (rows: Rows) => void; reject: (err: unknown) => void };

/** Kod HTTP z błędu klienta Google (zależnie od wersji w `status`, `code` albo `response`). */
function httpStatus(err: unknown): number {
  const e = err as { status?: unknown; code?: unknown; response?: { status?: unknown } } | null;
  return Number(e?.response?.status ?? e?.status ?? e?.code) || 0;
}

// Repozytorium na Google Sheets. Limit to 60 odczytów na minutę na całą aplikację, a zapytanie
// zbiorcze liczy się jako jedno. Dlatego zakładki potrzebne w tej samej chwili czytamy razem,
// równoczesne żądania dzielą jeden odczyt, a wynik zostaje na krótko w pamięci.
// Zapis to append (atomowy po stronie Google). Wyjątek: update() w Członkach i Konfiguracji.
export class SheetsRepository implements Repository {
  /** `dirty`: po własnym zapisie. Następny odczyt idzie do Google, a kopia zostaje na wypadek odmowy. */
  private cache = new Map<TabKey, { at: number; rows: Rows; dirty?: boolean }>();
  /** Zapisy w kolejce, osobno dla każdej zakładki. */
  private writes = new Map<TabKey, WriteJob[]>();
  private lastGood = new Map<TabKey, { json: string; rows: Rows }>();
  private issues: { at: number; list: HeaderIssue[] } | null = null;
  private failed = new Map<TabKey, { at: number; err: unknown }>();
  /** Odczyty w toku. Kolejne żądanie tej samej zakładki dołącza do nich, zamiast pytać Google. */
  private inflight = new Map<TabKey, Pending>();
  /** Kiedy ktoś ostatnio potrzebował danej zakładki. */
  private usedAt = new Map<TabKey, number>();
  /** Zakładki czekające na wspólne zapytanie. */
  private queue = new Map<TabKey, Pending>();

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
    this.usedAt.set(tab, Date.now());
    const hit = this.cache.get(tab);
    if (hit && !hit.dirty && Date.now() - hit.at < CACHE_TTL_MS) return clone<T>(hit.rows);
    const bad = this.failed.get(tab);
    if (bad && Date.now() - bad.at < FAIL_TTL_MS) return clone<T>(this.staleOr(tab, bad.err));
    try {
      return clone<T>(await (this.inflight.get(tab) ?? this.enqueue(tab)).promise);
    } catch (err) {
      return clone<T>(this.staleOr(tab, err));
    }
  }

  /** Ostatni udany odczyt, jeśli jest świeższy niż 2 minuty. Własne nowe wiersze już w nim są. */
  private staleOr(tab: TabKey, err: unknown): Rows {
    const hit = this.cache.get(tab);
    if (!hit || err instanceof SheetHeaderError || Date.now() - hit.at >= STALE_MAX_MS) throw err;
    console.warn(`[arkusz] ${TABS[tab].sheet}: podaję odczyt sprzed ${Math.round((Date.now() - hit.at) / 1000)} s.`, (err as Error)?.message);
    return hit.rows;
  }

  private enqueue(tab: TabKey): Pending {
    const pending = Promise.withResolvers<Rows>();
    this.inflight.set(tab, pending);
    // Pierwsza zakładka zamawia zapytanie, następne z tej samej chwili tylko do niego dołączają.
    if (this.queue.size === 0) queueMicrotask(() => void this.flush());
    this.queue.set(tab, pending);
    return pending;
  }

  /** Dokłada do zapytania zakładki, które za chwilę i tak byłyby potrzebne. */
  private addHotTabs(): void {
    const now = Date.now();
    for (const [tab, used] of this.usedAt) {
      if (now - used > HOT_MS || this.inflight.has(tab) || this.failed.has(tab)) continue;
      const hit = this.cache.get(tab);
      if (hit && !hit.dirty && now - hit.at < REFRESH_AFTER_MS) continue;
      // Nikt na nią jeszcze nie czeka, więc błąd obsłuży dopiero ten, kto o nią poprosi.
      this.enqueue(tab).promise.catch(() => undefined);
    }
  }

  private async flush(): Promise<void> {
    this.addHotTabs();
    const batch = [...this.queue];
    this.queue.clear();
    let sheets: string[][][];
    try {
      sheets = await this.fetchValues(batch.map(([tab]) => tab));
    } catch (err) {
      // Brak jednej zakładki (400) odrzuca całe zapytanie. Wtedy czytamy każdą osobno.
      if (batch.length > 1 && httpStatus(err) === 400) {
        await Promise.all(batch.map(async ([tab, p]) => {
          try {
            await this.settle(tab, p, (await this.fetchValues([tab]))[0]);
          } catch (e) {
            this.fail(tab, p, e);
          }
        }));
        return;
      }
      for (const [tab, p] of batch) this.fail(tab, p, err);
      return;
    }
    await Promise.all(batch.map(([tab, p], i) => this.settle(tab, p, sheets[i])));
  }

  private async fetchValues(tabs: TabKey[]): Promise<string[][][]> {
    const ranges = tabs.map((t) => `'${TABS[t].sheet}'`);
    const common = { spreadsheetId: this.spreadsheetId, valueRenderOption: "FORMATTED_VALUE" };
    if (ranges.length === 1) {
      const res = await this.sheets.spreadsheets.values.get({ ...common, range: ranges[0] });
      return [(res.data.values ?? []) as string[][]];
    }
    const res = await this.sheets.spreadsheets.values.batchGet({ ...common, ranges });
    return ranges.map((_, i) => (res.data.valueRanges?.[i]?.values ?? []) as string[][]);
  }

  private async settle(tab: TabKey, pending: Pending, values: string[][]): Promise<void> {
    try {
      const [header = [], ...body] = values;
      const rows = await this.mapRows(tab, header, body);
      // Zapis w trakcie odczytu usuwa go z `inflight`: taki wynik może nie mieć nowego wiersza.
      if (this.inflight.get(tab) === pending) {
        this.inflight.delete(tab);
        this.failed.delete(tab);
        this.cache.set(tab, { at: Date.now(), rows });
      }
      pending.resolve(rows);
    } catch (err) {
      this.fail(tab, pending, err);
    }
  }

  private fail(tab: TabKey, pending: Pending, err: unknown): void {
    if (this.inflight.get(tab) === pending) {
      this.inflight.delete(tab);
      this.failed.set(tab, { at: Date.now(), err });
    }
    pending.reject(err);
  }

  /** Po dopisaniu: następny odczyt idzie do arkusza, a gdy Google odmówi, kopia ma już nowe wiersze. */
  private noteAppended(tab: TabKey, rows: Rows): void {
    const hit = this.cache.get(tab);
    this.invalidate(tab);
    if (hit) this.cache.set(tab, { at: hit.at, rows: [...hit.rows, ...rows], dirty: true });
  }

  /** Po zmianie: następny odczyt ma pójść do arkusza, a trwający nie może zostać zapamiętany. */
  private invalidate(tab: TabKey): void {
    this.cache.delete(tab);
    // Odczyt, który dopiero czeka w kolejce, i tak zobaczy nowy wiersz.
    if (!this.queue.has(tab)) this.inflight.delete(tab);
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
      this.invalidate(t);
      this.failed.delete(t);
    }
    return out;
  }

  async append<T extends TabKey>(tab: T, row: Partial<Row<T>> | Partial<Row<T>>[]): Promise<void> {
    const rows = [row].flat().map((r) => {
      const cells = r as Record<string, string>;
      return Object.fromEntries(Object.keys(TABS[tab].columns).map((key) => [key, cells[key] ?? ""]));
    });
    if (!rows.length) return;
    const job = { ...Promise.withResolvers<void>(), rows };
    const waiting = this.writes.get(tab);
    if (waiting) waiting.push(job);
    else {
      this.writes.set(tab, [job]);
      void this.drain(tab);
    }
    return job.promise;
  }

  /** Jeden zapis zakładki naraz. Wiersze, które przyszły w trakcie, idą razem następnym zapytaniem. */
  private async drain(tab: TabKey): Promise<void> {
    const queue = this.writes.get(tab)!;
    while (queue.length) {
      let jobs: WriteJob[] = [];
      try {
        const { retries } = await withRetry(
          () => {
            // Przy powtórce zabieramy też tych, którzy doszli w czasie czekania na limit.
            jobs = [...queue];
            return this.sendRows(tab, jobs.flatMap((j) => j.rows));
          },
          APPEND_RETRY_MS,
          undefined,
          (err) => httpStatus(err) === 429,
        );
        if (retries > 0) console.warn(`[arkusz] ${TABS[tab].sheet}: zapis udał się po ${retries} powtórkach (limit Google)`);
        this.noteAppended(tab, jobs.flatMap((j) => j.rows));
        for (const j of jobs) j.resolve();
      } catch (err) {
        // 400 znaczy, że nic nie zapisano. Zły wiersz jednej osoby nie może zatrzymać pozostałych.
        if (jobs.length > 1 && httpStatus(err) === 400) await this.sendOneByOne(tab, jobs);
        else for (const j of jobs) j.reject(err);
      }
      queue.splice(0, jobs.length);
    }
    this.writes.delete(tab);
  }

  private async sendOneByOne(tab: TabKey, jobs: WriteJob[]): Promise<void> {
    for (const j of jobs) {
      try {
        await this.sendRows(tab, j.rows);
        this.noteAppended(tab, j.rows);
        j.resolve();
      } catch (err) {
        j.reject(err);
      }
    }
  }

  private async sendRows(tab: TabKey, rows: Rows): Promise<void> {
    let values = rows.map((cells) => Object.values(cells));
    // Członków i konfigurację ludzie edytują ręcznie i mogą przestawić kolumny, więc tu
    // trzymamy się nagłówków z arkusza. Pozostałe zakładki pilnuje ostrzeżenie o kolejności.
    if (MEMORY_ONLY_TABS.has(tab)) {
      const { header, indexByKey } = await this.fetchForWrite(tab);
      values = rows.map((cells) => {
        const out = Array.from({ length: header.length }, () => "");
        for (const [key, i] of Object.entries(indexByKey)) out[i] = cells[key];
        return out;
      });
    }
    await this.sheets.spreadsheets.values.append({
      spreadsheetId: this.spreadsheetId,
      range: `'${TABS[tab].sheet}'`,
      valueInputOption: "RAW",
      insertDataOption: "INSERT_ROWS",
      requestBody: { values },
    });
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
    this.invalidate(tab);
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
