import { MemoryRepository, type Repository } from "./repository.ts";
import { createSheetsClient, requireSpreadsheetId } from "./sheets-client.ts";
import { SheetsRepository } from "./sheets-repository.ts";
import { runtimeSnapshots } from "./snapshots.ts";
import { DEMO_SCENARIOS, PROMOCJA_COMPETENCIES, PROMOCJA_QUESTS } from "../seed/promocja.ts";
import { PROMOCJA_RUBRICS } from "../seed/rubrics.ts";
import { DEMO_LESSONS, DEMO_MODULES, DEMO_STEPS } from "../seed/modules.ts";

const globalForRepo = globalThis as unknown as { __ssuRepo?: Repository };

// Lokalny rozwój bez arkusza: pamięć z danymi demo (żeby było co klikać).
function devMemoryRepository(): MemoryRepository {
  return new MemoryRepository()
    .seed("config", [
      {
        semester: "2026/27L",
        deadline: "2027-01-31",
        trialStart: "2027-03-30",
        trialDeadline: "2027-04-13",
        superadmins: "admin@samorzad.ue.wroc.pl",
        clauseVersion: "v1",
      },
    ])
    .seed("members", [
      { email: "dev@samorzad.ue.wroc.pl", fullName: "Dev Uczestnik", committee: "PROMOCJA, HR", roles: "UCZESTNIK", track: "ŚWIEŻAK", active: "TRUE" },
      { email: "ala.rozik@samorzad.ue.wroc.pl", fullName: "Alicja Rózik", committee: "PROMOCJA", roles: "REVIEWER", active: "TRUE" },
      // Członek Zarządu na testach wewnętrznych: rozwiązuje questy i ocenia.
      { email: "zarzad.demo@samorzad.ue.wroc.pl", fullName: "Zofia Zarząd", committee: "PROMOCJA", roles: "REVIEWER,UCZESTNIK", track: "DZIAŁACZ", active: "TRUE" },
      { email: "delegat.demo@samorzad.ue.wroc.pl", fullName: "Dora Delegat", committee: "PROMOCJA", roles: "UCZESTNIK,ZASTEPCA_REVIEWERA", track: "DZIAŁACZ", active: "TRUE" },
      { email: "anna.demo@samorzad.ue.wroc.pl", fullName: "Anna Demo", committee: "PROMOCJA", roles: "UCZESTNIK", track: "ŚWIEŻAK", active: "TRUE" },
      { email: "borys.demo@samorzad.ue.wroc.pl", fullName: "Borys Demo", committee: "PROMOCJA", roles: "UCZESTNIK", track: "DZIAŁACZ", active: "TRUE" },
      { email: "tola.demo@samorzad.ue.wroc.pl", fullName: "Tola Demo", committee: "PROMOCJA", roles: "UCZESTNIK", track: "ŚWIEŻĄTKO", active: "TRUE" },
    ])
    // Gotowe zgłoszenia demo, żeby reviewer miał co oceniać.
    .seed("submissions", [
      { id: "a1b2c3d4-0000-4000-8000-000000000001", email: "anna.demo@samorzad.ue.wroc.pl", questId: "P-A", semester: "2026/27L", confidenceBefore: "5", answer: JSON.stringify({ link: "https://www.canva.com/design/demo-anna", text: "Zapisy otwarte! Dołącz do nas w piątek o 18:00, link w bio." }), status: "AWAITING_REVIEW", submittedAt: "2026-12-14T10:00:00Z" },
      { id: "e5f6a7b8-0000-4000-8000-000000000002", email: "borys.demo@samorzad.ue.wroc.pl", questId: "P-A", semester: "2026/27L", confidenceBefore: "2", answer: JSON.stringify({ link: "https://www.canva.com/design/demo-borys", text: "Przyjdź na wydarzenie, będzie fajnie i bardzo ciekawie." }), status: "AWAITING_REVIEW", submittedAt: "2026-12-14T11:00:00Z" },
    ])
    .seed("competencies", PROMOCJA_COMPETENCIES)
    .seed("quests", [...PROMOCJA_QUESTS, { ...PROMOCJA_QUESTS[0], id: "P-S1", title: "Pierwszy post", track: "ŚWIEŻĄTKO" }])
    .seed("rubrics", PROMOCJA_RUBRICS)
    .seed("scenarios", DEMO_SCENARIOS)
    .seed("modules", DEMO_MODULES)
    .seed("lessons", DEMO_LESSONS)
    .seed("steps", DEMO_STEPS);
}

export function getRepository(): Repository {
  // Singleton na globalThis, bo HMR w dev przeładowuje moduły i gubiłby pamięć.
  if (globalForRepo.__ssuRepo) return globalForRepo.__ssuRepo;

  // DATA_BACKEND=memory wymusza dane demo lokalnie, nawet gdy w .env.local jest
  // SPREADSHEET_ID. W produkcji ignorowane.
  const forceMemory =
    process.env.DATA_BACKEND === "memory" && process.env.NODE_ENV !== "production";

  if (process.env.SPREADSHEET_ID && !forceMemory) {
    globalForRepo.__ssuRepo = new SheetsRepository(createSheetsClient(), requireSpreadsheetId(), runtimeSnapshots());
  } else if (process.env.NODE_ENV !== "production") {
    globalForRepo.__ssuRepo = devMemoryRepository();
  } else {
    throw new Error("Brak SPREADSHEET_ID w środowisku produkcyjnym");
  }
  return globalForRepo.__ssuRepo;
}
