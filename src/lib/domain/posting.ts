import { formatMoney, parseNumber } from "./numbers.ts";

// Księgowanie w lekcji (krok KSIĘGOWANIE): plan kont, pozycje dekretu i ich sumy. Czysta logika.

export type Side = "Wn" | "Ma";

export interface Account {
  number: string;
  name: string;
}

/** Pozycja dekretu. `account` to indeks w planie kont. */
export interface Entry {
  side: Side;
  account: number;
  amount: number;
}

/** Pozycja w trakcie wpisywania: konto -1 = jeszcze nie wybrane, kwota to tekst z pola. */
export interface PostingRow {
  side: Side;
  account: number;
  amount: string;
}

const cents = (n: number) => Math.round(n * 100);
const sumOf = (entries: Entry[], side: Side) => entries.filter((e) => e.side === side).reduce((sum, e) => sum + cents(e.amount), 0) / 100;

/** Wiersze, w których cokolwiek wpisano. Puste na końcu nie przeszkadzają. */
export const filledRows = (rows: PostingRow[]) => rows.filter((r) => r.account >= 0 || r.amount.trim() !== "");

export const toEntries = (rows: PostingRow[]): Entry[] => filledRows(rows).map((r) => ({ ...r, amount: parseNumber(r.amount) ?? 0 }));

export function postingTotals(rows: PostingRow[]): { wn: number; ma: number; balanced: boolean } {
  const entries = toEntries(rows);
  const wn = sumOf(entries, "Wn");
  const ma = sumOf(entries, "Ma");
  return { wn, ma, balanced: wn > 0 && wn === ma };
}

/** Łączy pozycje na tym samym koncie i stronie, więc podział kwoty na części nie jest błędem. */
export function totalsByAccount(entries: Entry[]): Entry[] {
  const sums = new Map<string, Entry>();
  for (const e of entries) {
    const key = `${e.side}${e.account}`;
    const amount = (cents(sums.get(key)?.amount ?? 0) + cents(e.amount)) / 100;
    sums.set(key, { side: e.side, account: e.account, amount });
  }
  return [...sums.values()];
}

export const describeEntry = (e: Entry, accounts: Account[]) =>
  `${e.side} ${accounts[e.account].number} ${accounts[e.account].name} ${formatMoney(e.amount)}`;

/** Plan kont z `opcje` (`402 Usługi obce`) i wzorcowy zapis z `poprawna` (`Wn 402 1000`). */
export function parsePosting(chart: string[], raw: string): { accounts: Account[]; correct: Entry[]; errors: string[] } {
  const errors: string[] = [];
  const accounts = chart.map((line): Account => {
    const [number, ...name] = line.trim().split(/\s+/);
    return { number, name: name.join(" ") };
  });
  if (accounts.length < 2 || accounts.some((a) => !a.name)) errors.push("`opcje` to plan kont, co najmniej 2 linie w rodzaju `402 Usługi obce`");
  if (new Set(accounts.map((a) => a.number)).size !== accounts.length) errors.push("numery kont nie mogą się powtarzać");

  const correct: Entry[] = [];
  raw.split("\n").map((l) => l.trim()).filter(Boolean).forEach((line, i) => {
    const m = line.match(/^(Wn|Ma)\s+(\S+)\s+(.+)$/i);
    const amount = m ? parseNumber(m[3]) : null;
    if (!m || !amount || amount < 0) {
      errors.push(`zapis ${i + 1}: wpisz stronę, konto i kwotę, np. Wn 402 1000`);
      return;
    }
    const account = accounts.findIndex((a) => a.number === m[2]);
    if (account < 0) errors.push(`zapis ${i + 1}: konta ${m[2]} nie ma w planie kont`);
    correct.push({ side: m[1].toLowerCase() === "wn" ? "Wn" : "Ma", account, amount });
  });
  if (!errors.length && (correct.length < 2 || sumOf(correct, "Wn") !== sumOf(correct, "Ma"))) errors.push("strony Wn i Ma muszą być równe i mieć co najmniej po jednej pozycji");
  return { accounts, correct, errors };
}
