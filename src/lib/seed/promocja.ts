// Dane startowe Komisji Promocji (PILOT) wg SPEC sekcja 11.1.
// SZKIC treści do zatwierdzenia przez Komisję. Konkretna sytuacja pochodzi ze scenariusza,
// który aplikacja losuje z zakładki „Scenariusze”. Prawdziwej puli i rubryk nie trzymamy w repo,
// bo jest publiczne. Poniżej są tylko scenariusze demo.
// Akapity rozdziela pusta linia, bo tak dzieli je ekran questa.
import type { Row } from "../repo/schema.ts";

type Competency = Partial<Row<"competencies">>;
type Quest = Partial<Row<"quests">>;

const C = "PROMOCJA";

export const PROMOCJA_COMPETENCIES: Competency[] = [
  { id: "PR-01", committee: C, cluster: "Treści", name: "Pisanie treści promocyjnych", method: "QUEST" },
  { id: "PR-02", committee: C, cluster: "Treści", name: "SEO", method: "QUEST" },
  { id: "PR-03", committee: C, cluster: "Treści", name: "Hashtagi", method: "QUEST" },
  { id: "PR-04", committee: C, cluster: "Grafika i DTP", name: "Canva", method: "QUEST" },
  { id: "PR-05", committee: C, cluster: "Grafika i DTP", name: "Materiały do druku", method: "QUEST" },
  { id: "PR-06", committee: C, cluster: "Grafika i DTP", name: "Logo i identyfikacja wizualna", method: "QUEST" },
  { id: "PR-07", committee: C, cluster: "Grafika zaawansowana", name: "Programy specjalistyczne (Adobe)", method: "DEKLARACJA" },
  { id: "PR-08", committee: C, cluster: "Foto/wideo", name: "Zdjęcia (robienie i obróbka)", method: "DEKLARACJA" },
  { id: "PR-09", committee: C, cluster: "Foto/wideo", name: "Wideo (tworzenie i edycja)", method: "DEKLARACJA" },
  { id: "PR-10", committee: C, cluster: "Foto/wideo", name: "Reelsy i TikToki", method: "DEKLARACJA" },
  { id: "PR-11", committee: C, cluster: "Social media", name: "Zarządzanie platformami social media", method: "QUEST" },
  { id: "PR-12", committee: C, cluster: "Social media", name: "Strategia i planowanie publikacji", method: "QUEST" },
  { id: "PR-13", committee: C, cluster: "Social media zaawansowane", name: "Płatne kampanie", method: "DEKLARACJA" },
  { id: "PR-14", committee: C, cluster: "Social media zaawansowane", name: "Meta Business Suite", method: "DEKLARACJA" },
  { id: "PR-15", committee: C, cluster: "Web", name: "Projektowanie stron", method: "DEKLARACJA" },
];

export const PROMOCJA_QUESTS: Quest[] = [
  {
    id: "P-A",
    committee: C,
    order: "1",
    title: "Post",
    prompt:
      "Dostajesz wiadomość od koordynatora projektu (znajdziesz ją pod poleceniem). Zrób z niej grafikę w Canvie (1080 × 1350 px) i tekst posta: 2–3 zdania z wezwaniem do działania. Dodaj hashtagi, jeśli pasują do kanału.\n\nPrzygotuj materiał tak, jakby miał dziś iść do publikacji, razem z identyfikacją wizualną. Księga znaku Samorządu: https://samorzad.ue.wroc.pl/dokumenty/system-identyfikacji-wizualnej.pdf\n\nNa końcu dopisz, o co dopytasz koordynatora przed publikacją.\n\nWklej link do grafiki (Canva lub Dysk, z dostępem dla osób z linkiem), a tekst posta i pytania wpisz w polu odpowiedzi.",
    answerType: "LINK,TEKST",
    minutes: "15",
    gradingMode: "RUBRYKA",
    competencyIds: "PR-04,PR-01,PR-03,PR-06",
    active: "TRUE",
  },
  {
    id: "P-B",
    committee: C,
    order: "2",
    title: "Redakcja",
    prompt:
      "Napisz początek artykułu na stronę Samorządu na podstawie wiadomości pod poleceniem.\n\nCzytelnik trafia na stronę z wyszukiwarki i chce szybko wiedzieć, czy to dla niego.\n\nPodaj trzy rzeczy: frazę, którą student wpisze w wyszukiwarkę, tytuł (do ok. 60 znaków) i lead (3–4 zdania).",
    answerType: "TEKST",
    minutes: "10",
    gradingMode: "RUBRYKA",
    competencyIds: "PR-02,PR-01",
    active: "TRUE",
  },
  {
    id: "P-D",
    committee: C,
    order: "3",
    title: "Plan publikacji",
    prompt:
      "Zaplanuj najbliższy tydzień komunikacji projektu, który opisujemy pod poleceniem. Masz jedną osobę od grafiki, ok. 5 godzin pracy zespołu i zero budżetu.\n\nZapisz 4–5 publikacji w punktach: dzień, kanał, co i po co. Weź pod uwagę to, co się właśnie zmieniło.\n\nNa końcu podaj jedną liczbę, po której poznasz, że plan działa.",
    answerType: "TEKST",
    minutes: "10",
    gradingMode: "RUBRYKA",
    competencyIds: "PR-12,PR-11",
    active: "TRUE",
  },
  {
    id: "P-E",
    committee: C,
    order: "4",
    title: "Ocena treści",
    prompt:
      "Pod poleceniem są dwa posty i oba mają wady. Który puszczasz?\n\nUzasadnij wybór w 2–4 zdaniach, wskaż konkretne fragmenty i zaproponuj jedną poprawkę do wybranego posta.",
    answerType: "WYBÓR,TEKST",
    options: "Post A|Post B",
    minutes: "5",
    gradingMode: "RUBRYKA",
    competencyIds: "PR-11,PR-01",
    active: "TRUE",
  },
  // Wyłączone na pilotaż, żeby całość zmieściła się w 40 minutach.
  {
    id: "P-C",
    committee: C,
    order: "5",
    title: "Materiał do druku",
    prompt:
      "Zaprojektuj układ plakatu A3 na korytarz uczelni. Możesz opisać go słowami albo wkleić link do szkicu.\n\nBrief (wydarzenie zmyślone): „Dzień Kół Naukowych”, środa, 10 marca 2027, godz. 10:00–15:00, hol główny. Studenci poznają koła naukowe i mogą się od razu zapisać. Na plakacie ma być kod QR do listy kół.\n\nNapisz, co jest na górze, w środku i na dole, co widać z kilku metrów, a co dopiero z bliska, i gdzie stoi logo Samorządu.\n\nDopisz, jak przygotujesz plik do drukarni: format, spady, marginesy, kolory, rozdzielczość i typ pliku. Jeśli czegoś nie wiesz, napisz, kogo lub o co zapytasz.",
    answerType: "TEKST,LINK",
    minutes: "15",
    gradingMode: "RUBRYKA",
    competencyIds: "PR-05,PR-06",
    active: "FALSE",
  },
];

export const DEMO_SCENARIOS: Partial<Row<"scenarios">>[] = [
  {
    id: "DEMO-A",
    questId: "P-A",
    project: "Planszówki po sesji (demo)",
    message: "hej, w czwartek 18 lutego o 18:00 robimy planszówki dla studentów w klubie na kampusie. wstęp wolny, gry są na miejscu, można przyjść bez ekipy. zapisy przez formularz, link w bio",
    reviewNote: "Tu oceniający widzi notatkę do wariantu.",
    active: "TRUE",
    material: "/mascot/mysli.webp",
    materialAlt: "Nastukan myśli (zdjęcie demo)",
  },
  {
    id: "DEMO-B",
    questId: "P-B",
    project: "Giełda podręczników (demo)",
    message: "od 1 do 12 marca można oddać używane książki i kupić inne od starszych lat. cenę ustala sprzedający, nie bierzemy prowizji. punkt działa w dni robocze 10:00–14:00",
    reviewNote: "Tu oceniający widzi notatkę do wariantu.",
    active: "TRUE",
    material: "https://youtu.be/jNQXAC9IVRw",
    materialAlt: "Film demo",
  },
  {
    id: "DEMO-D",
    questId: "P-D",
    project: "Wieczór z absolwentami (demo)",
    message: "za 2 tygodnie spotkanie o pierwszej pracy po studiach. 120 miejsc, zapisanych 15.\n\nCo się zmieniło: jeden z gości przełożył przyjazd o godzinę.",
    reviewNote: "Tu oceniający widzi notatkę do wariantu.",
    active: "TRUE",
  },
  {
    id: "DEMO-E",
    questId: "P-E",
    project: "Warsztaty CV (demo)",
    message: "POST A: „Serdecznie zapraszamy na warsztaty z tworzenia CV, które odbędą się już niebawem. Liczba miejsc jest ograniczona!”\n\nPOST B: „Twoje CV ma jedną stronę. Rekruter też ma mało czasu. We wtorek, 16 marca, o 17:00 poprawimy je razem.”",
    reviewNote: "Tu oceniający widzi notatkę do wariantu.",
    active: "TRUE",
  },
];
