// Idempotentne przygotowanie arkusza: tworzy brakujące zakładki i wpisuje nagłówki.
// Nigdy nie usuwa ani nie nadpisuje istniejących danych.
// Użycie: npm run setup:sheet -- --superadmin imie@samorzad.ue.wroc.pl
import { createSheetsClient, requireSpreadsheetId } from "../src/lib/repo/sheets-client.ts";
import { TABS, headersOf, type TabKey } from "../src/lib/repo/schema.ts";

const argIdx = process.argv.indexOf("--superadmin");
const superadmin = argIdx > -1 ? process.argv[argIdx + 1] : undefined;

const sheets = createSheetsClient();
const spreadsheetId = requireSpreadsheetId();

const meta = await sheets.spreadsheets.get({ spreadsheetId });
const existing = new Set(meta.data.sheets?.map((s) => s.properties?.title));

const tabs = Object.keys(TABS) as TabKey[];
const missing = tabs.filter((t) => !existing.has(TABS[t].sheet));

if (missing.length) {
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: missing.map((t) => ({
        addSheet: { properties: { title: TABS[t].sheet, gridProperties: { frozenRowCount: 1 } } },
      })),
    },
  });
}

for (const t of tabs) {
  const range = `'${TABS[t].sheet}'!1:1`;
  const current = await sheets.spreadsheets.values.get({ spreadsheetId, range });
  if (!current.data.values?.[0]?.length) {
    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range,
      valueInputOption: "RAW",
      requestBody: { values: [headersOf(t)] },
    });
    console.log(`+ nagłówki: ${TABS[t].sheet}`);
  }
}

if (superadmin) {
  const cfg = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `'${TABS.config.sheet}'!A2:E2`,
  });
  if (!cfg.data.values?.length) {
    const row = Object.keys(TABS.config.columns).map((k) => (k === "superadmins" ? superadmin : ""));
    await sheets.spreadsheets.values.append({
      spreadsheetId,
      range: `'${TABS.config.sheet}'`,
      valueInputOption: "RAW",
      requestBody: { values: [row] },
    });
    console.log(`+ superadmin: ${superadmin}`);
  } else {
    console.log("Konfiguracja ma już wiersz, superadmina dodaj ręcznie w arkuszu.");
  }
}

console.log(`Gotowe. Nowe zakładki: ${missing.length}.`);
