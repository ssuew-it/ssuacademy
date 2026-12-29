import { OPTIONAL_COLUMNS, TABS, headersOf, type TabKey } from "./schema.ts";

export type HeaderCheck = {
  /** Klucz w kodzie -> numer kolumny w arkuszu (od 0). */
  indexByKey: Record<string, number>;
  /** Nagłówki nadpisane czymś innym, rozpoznane po miejscu kolumny. */
  repaired: { header: string; found: string; index: number }[];
  /** Kolumny, których nie da się wskazać bez zgadywania. */
  missing: string[];
  /** Rozpoznane kolumny stoją tam, gdzie w schemacie (append() dopisuje wartości po kolei). */
  inOrder: boolean;
};

export type HeaderIssue =
  | { sheet: string; kind: "overwritten"; header: string; found: string; cell: string }
  | { sheet: string; kind: "missing"; header: string }
  | { sheet: string; kind: "order" };

export class SheetHeaderError extends Error {
  constructor(sheet: string, missing: string[]) {
    super(`Zakładka ${sheet}: brakuje kolumn ${missing.join(", ")}`);
    this.name = "SheetHeaderError";
  }
}

/**
 * Dopasowuje pierwszy wiersz zakładki do schematu. Nadpisany nagłówek rozpoznajemy po pozycji
 * tylko wtedy, gdy większość kolumn ma nagłówki i wszystkie stoją na swoich miejscach. Po usunięciu
 * lub przestawieniu kolumny pozycja nic nie mówi, więc wtedy kolumna trafia do `missing`.
 */
export function inspectHeader(tab: TabKey, header: string[]): HeaderCheck {
  const keys = Object.keys(TABS[tab].columns);
  const names = headersOf(tab);
  const optional = new Set(OPTIONAL_COLUMNS[tab] ?? []);
  const cells = header.map((h) => String(h).trim());

  const indexByKey: Record<string, number> = {};
  const used = new Set<number>();
  names.forEach((name, pos) => {
    // Ten sam nagłówek dwa razy: wygrywa kolumna na swoim miejscu.
    const index = cells[pos] === name ? pos : cells.indexOf(name);
    if (index < 0) return;
    indexByKey[keys[pos]] = index;
    used.add(index);
  });

  const inOrder = keys.every((key, pos) => indexByKey[key] === undefined || indexByKey[key] === pos);
  const canRepair = inOrder && used.size * 2 > keys.length - optional.size;

  const repaired: HeaderCheck["repaired"] = [];
  const missing: string[] = [];
  keys.forEach((key, pos) => {
    if (indexByKey[key] !== undefined || optional.has(key)) return;
    if (canRepair) {
      indexByKey[key] = pos;
      repaired.push({ header: names[pos], found: cells[pos] ?? "", index: pos });
    } else missing.push(names[pos]);
  });
  return { indexByKey, repaired, missing, inOrder };
}
