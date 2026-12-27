// Moduł demonstracyjny tylko do lokalnego rozwoju (pamięć). Do arkusza produkcyjnego
// NIE trafia: tam treść wpisuje superadmin. Teksty merytoryczne to [PLACEHOLDER].
import type { Row } from "../repo/schema.ts";

export const DEMO_MODULES: Partial<Row<"modules">>[] = [
  {
    id: "DEMO",
    title: "Moduł demonstracyjny",
    description: "[PLACEHOLDER — opis modułu, np. regulamin, samorządność, liderstwo]",
    order: "1",
    active: "TRUE",
  },
];

export const DEMO_LESSONS: Partial<Row<"lessons">>[] = [
  { id: "DEMO-1", moduleId: "DEMO", order: "1", title: "Pierwsza lekcja", minutes: "3", active: "TRUE" },
  { id: "DEMO-2", moduleId: "DEMO", order: "2", title: "Scenariusz", minutes: "2", active: "TRUE" },
];

export const DEMO_STEPS: Partial<Row<"steps">>[] = [
  { lessonId: "DEMO-1", order: "1", type: "KARTA", title: "Najważniejsze", body: "[PLACEHOLDER — karta wiedzy: najważniejsza zasada w 2-3 zdaniach]\n\n[PLACEHOLDER — drugi akapit]" },
  { lessonId: "DEMO-1", order: "2", type: "WYBÓR", body: "[PLACEHOLDER — pytanie jednokrotnego wyboru]", options: "[PLACEHOLDER opcja A]|[PLACEHOLDER opcja B]|[PLACEHOLDER opcja C]", correct: "2", explanation: "[PLACEHOLDER — dlaczego B]" },
  { lessonId: "DEMO-1", order: "3", type: "PRAWDA_FAŁSZ", body: "[PLACEHOLDER — twierdzenie do oceny]", correct: "PRAWDA", explanation: "[PLACEHOLDER — wyjaśnienie]" },
  { lessonId: "DEMO-2", order: "1", type: "SCENARIUSZ", title: "Co zrobisz, gdy…?", body: "[PLACEHOLDER — krótka sytuacja z życia Samorządu]", options: "[PLACEHOLDER działanie 1]::[PLACEHOLDER komentarz 1]|[PLACEHOLDER działanie 2]::[PLACEHOLDER komentarz 2]", correct: "2", explanation: "[PLACEHOLDER — podsumowanie]" },
  { lessonId: "DEMO-2", order: "2", type: "KOD", title: "Suma", body: "Napisz funkcję, która zwraca sumę dwóch liczb.\n\n```\nsuma(2, 3) // 5\n```", options: "function suma(a, b) {\n  // tu wpisz kod\n}\n===\nfunction suma(a, b) {\n  return a + b;\n}", correct: "suma(2, 3) => 5\nsuma(-1, 1) => 0", explanation: "return oddaje wynik temu, kto wywołał funkcję." },
];
