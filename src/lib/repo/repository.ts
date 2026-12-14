import type { Row, TabKey } from "./schema.ts";
import { TABS } from "./schema.ts";

// Abstrakcja nad magazynem danych. Dziś Google Sheets, w testach pamięć.
// Dzięki temu można wymienić magazyn bez zmiany logiki biznesowej.
export interface Repository {
  readAll<T extends TabKey>(tab: T): Promise<Row<T>[]>;
  append<T extends TabKey>(tab: T, row: Partial<Row<T>>): Promise<void>;
}

export function emptyRow<T extends TabKey>(tab: T): Row<T> {
  const out: Record<string, string> = {};
  for (const key of Object.keys(TABS[tab].columns)) out[key] = "";
  return out as Row<T>;
}

export class MemoryRepository implements Repository {
  private data = new Map<TabKey, Record<string, string>[]>();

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

  async append<T extends TabKey>(tab: T, row: Partial<Row<T>>): Promise<void> {
    const rows = this.data.get(tab) ?? [];
    rows.push({ ...emptyRow(tab), ...row } as Record<string, string>);
    this.data.set(tab, rows);
  }
}
