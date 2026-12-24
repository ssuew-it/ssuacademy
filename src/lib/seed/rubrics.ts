// Rubryki DEMO: nazwy kryteriów i identyfikatory są prawdziwe, opisy poziomów zastępcze.
// Repo jest publiczne, więc prawdziwe opisy są tylko w zakładce „Rubryki” arkusza.
import type { Row } from "../repo/schema.ts";

type RubricRow = Partial<Row<"rubrics">>;

function criterion(
  questId: string,
  criterionId: string,
  name: string,
  levels: [string, string, string],
): RubricRow[] {
  return levels.map((description, i) => ({
    questId,
    criterionId,
    criterion: name,
    level: String(i + 1),
    levelDescription: description,
    weight: "1",
  }));
}

const DEMO_LEVELS: [string, string, string] = ["Opis poziomu 1 (demo)", "Opis poziomu 2 (demo)", "Opis poziomu 3 (demo)"];

export const PROMOCJA_RUBRICS: RubricRow[] = [
  ...criterion("P-A", "PA-1", "Przekaz i hierarchia", DEMO_LEVELS),
  ...criterion("P-A", "PA-2", "Spójność z identyfikacją SSUEW", DEMO_LEVELS),
  ...criterion("P-A", "PA-3", "Copy i CTA", DEMO_LEVELS),
  ...criterion("P-A", "PA-4", "Gotowość do publikacji", DEMO_LEVELS),
  ...criterion("P-B", "PB-1", "Lead: zwięzłość i informacyjność", DEMO_LEVELS),
  ...criterion("P-B", "PB-2", "Tytuł SEO: fraza kluczowa i długość", DEMO_LEVELS),
  ...criterion("P-B", "PB-3", "Poprawność językowa", DEMO_LEVELS),
  ...criterion("P-C", "PC-1", "Czytelność układu", DEMO_LEVELS),
  ...criterion("P-C", "PC-2", "Uwzględnienie wymogów druku", DEMO_LEVELS),
  ...criterion("P-C", "PC-3", "Spójność identyfikacji", DEMO_LEVELS),
  ...criterion("P-D", "PD-1", "Realizm planu", DEMO_LEVELS),
  ...criterion("P-D", "PD-2", "Dopasowanie kanałów do odbiorców", DEMO_LEVELS),
  ...criterion("P-D", "PD-3", "Jakość uzasadnienia", DEMO_LEVELS),
  ...criterion("P-E", "PE-1", "Trafność wyboru", DEMO_LEVELS),
  ...criterion("P-E", "PE-2", "Jakość uzasadnienia", DEMO_LEVELS),
];
