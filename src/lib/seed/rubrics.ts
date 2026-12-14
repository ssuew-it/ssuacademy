// Rubryki Promocji wg SPEC sekcja 11.1. Skala 3-stopniowa (1 = początkujący,
// 2 = samodzielny, 3 = mocny). P-A to szkic ze SPEC-a do sfinalizowania przez
// reviewera. Pozostałe questy mają nazwane kryteria, a opisy poziomów to
// placeholdery, które pisze Alicja Rózik (agent ich nie wymyśla).
import type { Row } from "../repo/schema.ts";

type RubricRow = Partial<Row<"rubrics">>;

const PLACEHOLDER = "[PLACEHOLDER — opis poziomu od Alicji Rózik]";

function criterion(
  questId: string,
  criterionId: string,
  name: string,
  levels: [string, string, string] = [PLACEHOLDER, PLACEHOLDER, PLACEHOLDER],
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

export const PROMOCJA_RUBRICS: RubricRow[] = [
  ...criterion("P-A", "PA-1", "Przekaz i hierarchia", [
    "Nie wiadomo, o co chodzi albo za dużo elementów",
    "Główny przekaz czytelny, hierarchia częściowa",
    "Przekaz widoczny od razu, wyraźna hierarchia (tytuł, data, miejsce, CTA)",
  ]),
  ...criterion("P-A", "PA-2", "Spójność z identyfikacją SSUEW", [
    "Własne kolory i fonty, brak spójności",
    "Logo i część elementów zgodne",
    "Spójne z identyfikacją Samorządu",
  ]),
  ...criterion("P-A", "PA-3", "Copy i CTA", [
    "Brak CTA lub błędy",
    "CTA jest, ton niedopasowany do kanału",
    "Jasne CTA, ton dopasowany, brak błędów",
  ]),
  ...criterion("P-A", "PA-4", "Gotowość do publikacji", [
    "Wymaga przerobienia",
    "Drobne poprawki",
    "Można publikować",
  ]),

  ...criterion("P-B", "PB-1", "Lead: zwięzłość i informacyjność"),
  ...criterion("P-B", "PB-2", "Tytuł SEO: fraza kluczowa i długość"),
  ...criterion("P-B", "PB-3", "Poprawność językowa"),

  ...criterion("P-C", "PC-1", "Czytelność układu"),
  ...criterion("P-C", "PC-2", "Uwzględnienie wymogów druku"),
  ...criterion("P-C", "PC-3", "Spójność identyfikacji"),

  ...criterion("P-D", "PD-1", "Realizm planu"),
  ...criterion("P-D", "PD-2", "Dopasowanie kanałów do odbiorców"),
  ...criterion("P-D", "PD-3", "Jakość uzasadnienia"),

  ...criterion("P-E", "PE-1", "Trafność wyboru"),
  ...criterion("P-E", "PE-2", "Jakość uzasadnienia"),
];
