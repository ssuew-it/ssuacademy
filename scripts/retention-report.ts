// Raport retencji: ile danych osobowych leży w arkuszu, per semestr.
// Tylko ODCZYT. SPEC: wyniki przechowujemy do końca kadencji, potem usunięcie
// lub anonimizacja. Samo usunięcie robi człowiek w arkuszu (patrz docs/RUNBOOK.md),
// bo system celowo nie ma operacji kasowania (append-only).
// Użycie: npm run retention
import { createSheetsClient, requireSpreadsheetId } from "../src/lib/repo/sheets-client.ts";
import { SheetsRepository } from "../src/lib/repo/sheets-repository.ts";

const repo = new SheetsRepository(createSheetsClient(), requireSpreadsheetId());

const submissions = await repo.readAll("submissions");
const declarations = await repo.readAll("declarations");
const events = await repo.readAll("events");
const log = await repo.readAll("log");

const bySem = new Map<string, { zgloszenia: number; deklaracje: number }>();
const bump = (sem: string, k: "zgloszenia" | "deklaracje") => {
  const cur = bySem.get(sem) ?? { zgloszenia: 0, deklaracje: 0 };
  cur[k]++;
  bySem.set(sem, cur);
};
for (const s of submissions) bump(s.semester || "?", "zgloszenia");
for (const d of declarations) bump(d.semester || "?", "deklaracje");

console.log("Semestr -> wiersze z danymi osobowymi");
for (const [sem, c] of [...bySem].sort()) console.log(`  ${sem}: zgłoszenia=${c.zgloszenia}, deklaracje=${c.deklaracje}`);
console.log(`Zdarzenia (e-maile + punkty): ${events.length}, Log: ${log.length}`);
console.log("Do usunięcia/anonimizacji po kadencji: Zgłoszenia, Oceny, Deklaracje, WynikiKompetencji, Zdarzenia, Odznaki, Uwagi, Log (kolumna email).");
