// Dane startowe Komisji Promocji (PILOT) wg SPEC sekcja 11.1.
// Treści oznaczone [PLACEHOLDER ...] muszą dostarczyć osoby merytoryczne,
// agent niczego nie zgaduje (SPEC sekcja 0 pkt 2).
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
      "Zrób w Canvie grafikę na Instagram dla wydarzenia z briefu i dopisz copy (2–3 zdania) z wezwaniem do działania.\n\n[PLACEHOLDER — brief od Alicji Rózik: nazwa wydarzenia, data, miejsce, odbiorca, logo i kolory SSUEW]\n\nWklej link do grafiki (Canva, Dysk) i napisz copy.",
    answerType: "LINK,TEKST",
    minutes: "20",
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
      "Napisz lead artykułu na stronę (3–4 zdania) i zaproponuj tytuł pod SEO z frazą kluczową.\n\n[PLACEHOLDER — temat artykułu od Alicji Rózik]",
    answerType: "TEKST",
    minutes: "10",
    gradingMode: "RUBRYKA",
    competencyIds: "PR-02,PR-01",
    active: "TRUE",
  },
  {
    id: "P-C",
    committee: C,
    order: "3",
    title: "Materiał do druku",
    prompt:
      "Zaproponuj układ ulotki lub plakatu A3: opisz go słowami albo wklej link do szkicu. Uwzględnij wymagania druku.\n\n[PLACEHOLDER — wymagania druku od Alicji Rózik]",
    answerType: "TEKST,LINK",
    minutes: "15",
    gradingMode: "RUBRYKA",
    competencyIds: "PR-05,PR-06",
    active: "TRUE",
  },
  {
    id: "P-D",
    committee: C,
    order: "4",
    title: "Plan publikacji",
    prompt:
      "Wydarzenie jest za 2 tygodnie. Zaplanuj tygodniowy plan publikacji na 3 kanały i uzasadnij wybór kanałów.\n\n[PLACEHOLDER — opis wydarzenia od Alicji Rózik]",
    answerType: "TEKST",
    minutes: "15",
    gradingMode: "RUBRYKA",
    competencyIds: "PR-12,PR-11",
    active: "TRUE",
  },
  {
    id: "P-E",
    committee: C,
    order: "5",
    title: "Ocena treści",
    prompt:
      "Masz dwa posty o różnej jakości. Wybierz lepszy i uzasadnij swój wybór.\n\n[PLACEHOLDER — dwa posty do oceny od Alicji Rózik]",
    answerType: "WYBÓR,TEKST",
    options: "Post A|Post B",
    minutes: "5",
    gradingMode: "RUBRYKA",
    competencyIds: "PR-11,PR-01",
    active: "TRUE",
  },
];
