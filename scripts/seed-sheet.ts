// Wgrywa dane startowe Promocji (kompetencje i questy) do arkusza.
// Bezpieczne: zakładka, która ma już wiersze danych, jest pomijana (nic nie nadpisuje).
// Użycie: npm run seed:sheet   (po npm run setup:sheet)
// Uwaga: Node tylko zdejmuje typy, więc bez zaawansowanej składni TS (np. instantiation expressions).
import { createSheetsClient, requireSpreadsheetId } from "../src/lib/repo/sheets-client.ts";
import { SheetsRepository } from "../src/lib/repo/sheets-repository.ts";
import { PROMOCJA_COMPETENCIES, PROMOCJA_QUESTS } from "../src/lib/seed/promocja.ts";
import { PROMOCJA_RUBRICS } from "../src/lib/seed/rubrics.ts";

const repo = new SheetsRepository(createSheetsClient(), requireSpreadsheetId());

async function seed(tab: "competencies" | "quests" | "rubrics", rows: Record<string, string>[]) {
  const existing = await repo.readAll(tab);
  if (existing.length > 0) {
    console.log(`= ${tab}: już ${existing.length} wierszy, pomijam`);
    return;
  }
  for (const row of rows) await repo.append(tab, row);
  console.log(`+ ${tab}: dodano ${rows.length}`);
}

await seed("competencies", PROMOCJA_COMPETENCIES as Record<string, string>[]);
await seed("quests", PROMOCJA_QUESTS as Record<string, string>[]);
await seed("rubrics", PROMOCJA_RUBRICS as Record<string, string>[]);
