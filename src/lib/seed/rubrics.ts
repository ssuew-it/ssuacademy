// Rubryki Promocji wg SPEC sekcja 11.1. Skala 3-stopniowa (1 = początkujący,
// 2 = samodzielny, 3 = mocny). P-A pochodzi ze SPEC-a, opisy P-B do P-E to SZKIC.
// Całość zatwierdza reviewer (Alicja Rózik).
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

  ...criterion("P-B", "PB-1", "Lead: zwięzłość i informacyjność", [
    "Po leadzie nie wiadomo, co się dzieje, dla kogo albo kiedy",
    "Najważniejsze informacje są, ale giną wśród zbędnych zdań",
    "Pierwsze zdania mówią co, dla kogo i kiedy, bez zbędnych słów",
  ]),
  ...criterion("P-B", "PB-2", "Tytuł SEO: fraza kluczowa i długość", [
    "Brak frazy kluczowej albo tytuł nie mówi, o czym jest tekst",
    "Fraza jest, ale mało prawdopodobna w wyszukiwarce albo tytuł jest za długi",
    "Fraza, którą student naprawdę wpisze, blisko początku; tytuł do ok. 60 znaków brzmi naturalnie",
  ]),
  ...criterion("P-B", "PB-3", "Poprawność językowa", [
    "Błędy utrudniają czytanie",
    "Pojedyncze błędy albo niezręczne zdania",
    "Tekst bez błędów, zdania proste i płynne",
  ]),

  ...criterion("P-C", "PC-1", "Czytelność układu", [
    "Nie wiadomo, co jest najważniejsze, albo brakuje daty lub miejsca",
    "Komplet informacji, ale kilka elementów walczy o uwagę",
    "Z daleka widać co i kiedy, z bliska szczegóły i kod QR",
  ]),
  ...criterion("P-C", "PC-2", "Uwzględnienie wymogów druku", [
    "Brak informacji o przygotowaniu pliku",
    "Część wymogów podana, brakuje np. spadów albo rozdzielczości",
    "Format, spady, marginesy, kolory, rozdzielczość i typ pliku podane albo wskazane do ustalenia z drukarnią",
  ]),
  ...criterion("P-C", "PC-3", "Spójność identyfikacji", [
    "Brak logo albo wygląd niezwiązany z Samorządem",
    "Logo jest, ale kolory lub fonty są przypadkowe",
    "Logo ma swoje miejsce, a kolory i fonty wynikają z identyfikacji Samorządu",
  ]),

  ...criterion("P-D", "PD-1", "Realizm planu", [
    "Planu nie da się wykonać w podanym czasie i składzie",
    "Plan wykonalny, ale napięty albo bez wskazania dni",
    "Plan mieści się w 5 godzinach, ma dni i kolejność prac",
  ]),
  ...criterion("P-D", "PD-2", "Dopasowanie kanałów do odbiorców", [
    "Kanały wybrane bez związku z odbiorcami",
    "Kanały pasują, ale wszędzie idzie ta sama treść",
    "Kanały pasują do studentów ostatnich lat, a treść jest dopasowana do każdego z nich",
  ]),
  ...criterion("P-D", "PD-3", "Jakość uzasadnienia", [
    "Brak uzasadnienia albo ogólniki",
    "Uzasadnienie jest, ale nie odnosi się do celu, czyli zapisów",
    "Uzasadnienie łączy kanały, odbiorców i cel, a wybrana liczba pokaże efekt",
  ]),

  ...criterion("P-E", "PE-1", "Trafność wyboru", [
    "Wybór nie wynika z treści postów",
    "Wybór sensowny, ale oparty na jednej cesze",
    "Wybór uwzględnia odbiorcę, konkret i wezwanie do działania",
  ]),
  ...criterion("P-E", "PE-2", "Jakość uzasadnienia", [
    "Opinia bez przykładów („lepiej brzmi”)",
    "Wskazany co najmniej jeden konkretny fragment",
    "Konkretne fragmenty z wyjaśnieniem, jak działają na odbiorcę, i trafna poprawka",
  ]),
];
