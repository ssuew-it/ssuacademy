import { MemoryRepository, type Repository } from "./repository.ts";
import { createSheetsClient, requireSpreadsheetId } from "./sheets-client.ts";
import { SheetsRepository } from "./sheets-repository.ts";

let instance: Repository | undefined;

export function getRepository(): Repository {
  if (instance) return instance;
  if (process.env.SPREADSHEET_ID) {
    instance = new SheetsRepository(createSheetsClient(), requireSpreadsheetId());
  } else if (process.env.NODE_ENV !== "production") {
    // Lokalnie bez arkusza: pusta pamięć (nikt nie jest autoryzowany).
    instance = new MemoryRepository();
  } else {
    throw new Error("Brak SPREADSHEET_ID w środowisku produkcyjnym");
  }
  return instance;
}
