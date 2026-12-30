import type { HeaderIssue } from "./headers.ts";
import type { Row, TabKey } from "./schema.ts";
import { TABS } from "./schema.ts";

export type EditableTab = "members" | "config";

// Abstrakcja nad magazynem danych. Dziś Google Sheets, w testach pamięć.
// Dzięki temu można wymienić magazyn bez zmiany logiki biznesowej.
export interface Repository {
  readAll<T extends TabKey>(tab: T): Promise<Row<T>[]>;
  /** Dopisuje wiersz albo kilka wierszy jednym zapisem (wszystkie albo żaden). */
  append<T extends TabKey>(tab: T, row: Partial<Row<T>> | Partial<Row<T>>[]): Promise<void>;
  /**
   * Zmienia wskazane pola we wszystkich pasujących wierszach i zwraca ich liczbę. Tylko dla
   * Członków i Konfiguracji: reszta danych jest dopisywana, a nie poprawiana.
   */
  update<T extends EditableTab>(tab: T, match: (row: Row<T>) => boolean, patch: Partial<Row<T>>): Promise<number>;
  /** Tworzy brakujące zakładki i nagłówki. Nigdy nie nadpisuje danych. Zwraca, co zrobiono z każdą. */
  ensureTabs(tabs: TabKey[]): Promise<Partial<Record<TabKey, "created" | "headers" | "exists">>>;
  /** Zepsute nagłówki w arkuszu, do ostrzeżenia administratora. */
  headerIssues(): Promise<HeaderIssue[]>;
}

export function emptyRow<T extends TabKey>(tab: T): Row<T> {
  const out: Record<string, string> = {};
  for (const key of Object.keys(TABS[tab].columns)) out[key] = "";
  return out as Row<T>;
}

export class MemoryRepository implements Repository {
  private data = new Map<TabKey, Record<string, string>[]>();

  async ensureTabs(tabs: TabKey[]): Promise<Partial<Record<TabKey, "created" | "headers" | "exists">>> {
    const out: Partial<Record<TabKey, "created" | "headers" | "exists">> = {};
    for (const tab of tabs) {
      out[tab] = this.data.has(tab) ? "exists" : "created";
      if (!this.data.has(tab)) this.data.set(tab, []);
    }
    return out;
  }

  async headerIssues(): Promise<HeaderIssue[]> {
    return [];
  }

  seed<T extends TabKey>(tab: T, rows: Partial<Row<T>>[]): this {
    this.data.set(
      tab,
      rows.map((r) => ({ ...emptyRow(tab), ...r }) as Record<string, string>),
    );
    return this;
  }

  async readAll<T extends TabKey>(tab: T): Promise<Row<T>[]> {
    return (this.data.get(tab) ?? []).map((r) => ({ ...r })) as Row<T>[];
  }

  async append<T extends TabKey>(tab: T, row: Partial<Row<T>> | Partial<Row<T>>[]): Promise<void> {
    const rows = this.data.get(tab) ?? [];
    for (const r of [row].flat()) rows.push(Object.assign(emptyRow(tab), r) as Record<string, string>);
    this.data.set(tab, rows);
  }

  async update<T extends EditableTab>(tab: T, match: (row: Row<T>) => boolean, patch: Partial<Row<T>>): Promise<number> {
    const hits = (this.data.get(tab) ?? []).filter((r) => match({ ...r } as Row<T>));
    for (const r of hits) Object.assign(r, patch);
    return hits.length;
  }
}
