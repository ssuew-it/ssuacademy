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
  { id: "DEMO-3", moduleId: "DEMO", order: "3", title: "Wszystkie rodzaje odpowiedzi", minutes: "5", active: "TRUE" },
];

export const DEMO_STEPS: Partial<Row<"steps">>[] = [
  { lessonId: "DEMO-1", order: "1", type: "KARTA", title: "Najważniejsze", body: "[PLACEHOLDER — karta wiedzy: najważniejsza zasada w 2-3 zdaniach]\n\n[PLACEHOLDER — drugi akapit]" },
  { lessonId: "DEMO-1", order: "2", type: "WYBÓR", body: "[PLACEHOLDER — pytanie jednokrotnego wyboru]", options: "[PLACEHOLDER opcja A]|[PLACEHOLDER opcja B]|[PLACEHOLDER opcja C]", correct: "2", explanation: "[PLACEHOLDER — dlaczego B]" },
  { lessonId: "DEMO-1", order: "3", type: "PRAWDA_FAŁSZ", body: "[PLACEHOLDER — twierdzenie do oceny]", correct: "PRAWDA", explanation: "[PLACEHOLDER — wyjaśnienie]" },
  { lessonId: "DEMO-2", order: "1", type: "SCENARIUSZ", title: "Co zrobisz, gdy…?", body: "[PLACEHOLDER — krótka sytuacja z życia Samorządu]", options: "[PLACEHOLDER działanie 1]::[PLACEHOLDER komentarz 1]|[PLACEHOLDER działanie 2]::[PLACEHOLDER komentarz 2]", correct: "2", explanation: "[PLACEHOLDER — podsumowanie]" },
  { lessonId: "DEMO-2", order: "2", type: "KOD", title: "Suma", body: "Napisz funkcję, która zwraca sumę dwóch liczb.\n\n```\nsuma(2, 3) // 5\n```", options: "function suma(a, b) {\n  // tu wpisz kod\n}\n===\nfunction suma(a, b) {\n  return a + b;\n}", correct: "suma(2, 3) => 5\nsuma(-1, 1) => 0", explanation: "return oddaje wynik temu, kto wywołał funkcję." },
  { lessonId: "DEMO-3", order: "1", type: "WIELE", body: "Które liczby są parzyste?", options: "2|3|4|7", correct: "1,3", explanation: "Dzielą się przez 2 bez reszty." },
  { lessonId: "DEMO-3", order: "2", type: "KOLEJNOŚĆ", body: "Ułóż od najmniejszej.", options: "jeden|dwa|trzy|cztery", explanation: "Od jednego do czterech." },
  { lessonId: "DEMO-3", order: "3", type: "DOPASUJ", body: "Owoc czy warzywo?", options: "Jabłko::owoc|Marchew::warzywo|Gruszka::owoc", explanation: "Marchew jest korzeniem." },
  { lessonId: "DEMO-3", order: "4", type: "LUKI", title: "Uzupełnij", body: "Dwa razy dwa to ___, a dwa razy trzy to ___.\n\n```\nlet x = ___;\n```", options: "4|6|5|9", correct: "1,2,3", explanation: "Ostatnia luka to 5." },
  { lessonId: "DEMO-3", order: "5", type: "LICZBA", body: "Ile to 100 zł plus 23%?", options: "zł", correct: "123", explanation: "100 + 23." },
  { lessonId: "DEMO-3", order: "6", type: "WPISZ", body: "Jakim słowem funkcja oddaje wynik?", correct: "return", explanation: "Po return funkcja kończy pracę." },
  { lessonId: "DEMO-3", order: "7", type: "ZNAJDŹ", body: "W rachunku jest jeden błąd.", options: "Rachunek 1/2027\nDwie kawy po 10 zł: 20 zł\nTrzy herbaty po 5 zł: 18 zł\nWoda: 4 zł", correct: "3", explanation: "3 razy 5 to 15." },
  { lessonId: "DEMO-3", order: "8", type: "TEKST", body: "Napisz jedno zdanie zaproszenia na planszówki.", options: "Jest dzień i godzina|Wiadomo, gdzie to jest", correct: "Wpadnij na planszówki w czwartek o 18:00 do klubu na kampusie.", explanation: "Krótko i z konkretem." },
];
