// Dane startowe Komisji Promocji (PILOT) wg SPEC sekcja 11.1.
// SZKIC treści do zatwierdzenia przez Alicję Rózik. Wydarzenia w poleceniach są
// zmyślone na potrzeby ćwiczeń. Zasady logo pochodzą z księgi znaku SSUEW.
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
      "Zrób w Canvie grafikę na Instagram (post 1080 × 1350 px) i napisz do niej tekst: 2–3 zdania z wezwaniem do działania i 3 hashtagi.\n\nBrief (wydarzenie zmyślone): „Planszówki po sesji”, wieczór gier dla studentów UEW. Czwartek, 18 lutego 2027, godz. 18:00, klub studencki na kampusie. Wstęp wolny, gry są na miejscu, można przyjść bez ekipy.\n\nOdbiorca: osoby z pierwszego roku, które nie znają jeszcze wielu ludzi na uczelni.\n\nCel posta: zapisy przez formularz, link jest w bio.\n\nLogo ma trzy dozwolone wersje: niebieską (#1477B5), białą i czarną. Skaluj je tylko proporcjonalnie i zostaw wokół wolne miejsce. Księga znaku: https://samorzad.ue.wroc.pl/dokumenty/system-identyfikacji-wizualnej.pdf\n\nWklej link do grafiki (Canva lub Dysk, z dostępem dla osób z linkiem), a tekst posta wpisz w polu odpowiedzi.",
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
      "Napisz początek artykułu na stronę Samorządu: tytuł z frazą kluczową i lead (3–4 zdania).\n\nTemat (sytuacja zmyślona): Samorząd rusza z giełdą podręczników. Od 1 do 12 marca 2027 studenci UEW mogą oddać używane książki i kupić inne od osób ze starszych lat. Cenę ustala sprzedający, a Samorząd nie pobiera prowizji. Punkt działa w dni robocze w godz. 10:00–14:00.\n\nCzytelnik trafia na stronę z wyszukiwarki i chce szybko wiedzieć, czy to dla niego.\n\nW odpowiedzi podaj trzy rzeczy: frazę kluczową, którą wybierasz, tytuł (do ok. 60 znaków) i lead.",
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
      "Zaplanuj tydzień publikacji na 3 kanałach i uzasadnij, dlaczego wybierasz właśnie te.\n\nBrief (wydarzenie zmyślone): za 2 tygodnie odbędzie się „Wieczór z absolwentami UEW”, spotkanie o pierwszej pracy po studiach. 120 miejsc, obowiązują zapisy. Odbiorcy: studenci ostatnich lat licencjatu i magisterki. Na razie zapisało się 15 osób.\n\nMasz do dyspozycji jedną osobę od grafiki i ok. 5 godzin pracy zespołu w tym tygodniu. Budżetu na reklamę nie ma.\n\nZapisz 4–5 publikacji w punktach: dzień, kanał, co publikujesz, po co. Na końcu dodaj 2–3 zdania uzasadnienia i jedną liczbę, po której poznasz, że plan działa.",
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
      "Oba posty zapowiadają to samo zmyślone wydarzenie. Wybierz lepszy i uzasadnij wybór w 2–4 zdaniach.\n\nPOST A: „Samorząd Studentów serdecznie zaprasza wszystkich zainteresowanych studentów na warsztaty z tworzenia CV, które odbędą się już niebawem. Podczas warsztatów poruszone zostaną liczne ciekawe zagadnienia. Liczba miejsc jest ograniczona. Zachęcamy do udziału! #samorząd #studenci #warsztaty #cv #praca #kariera #uczelnia #wrocław”\n\nPOST B: „Twoje CV ma jedną stronę. Rekruter też ma mało czasu. We wtorek, 16 marca, o 17:00 w sali 12 przejrzymy je razem i poprawimy na miejscu. Weź laptopa i swoje CV, nawet jeśli jest puste. 25 miejsc, zapisy w linku w bio. #UEW #CV”\n\nWskaż konkretne fragmenty, które działają albo przeszkadzają, i zaproponuj jedną poprawkę do posta, który wybierasz.",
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
