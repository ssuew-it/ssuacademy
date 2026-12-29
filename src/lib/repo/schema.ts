// Jedyne źródło prawdy o zakładkach arkusza.
// Klucze (po lewej) to identyfikatory w kodzie, nagłówki (po prawej) to polskie
// nagłówki kolumn w arkuszu, zgodnie z SPEC sekcja 8.
// Plik bez importów, bo korzysta z niego też scripts/setup-sheet.ts.

export const TABS = {
  members: {
    sheet: "Członkowie",
    columns: {
      email: "email",
      fullName: "imię_nazwisko",
      committee: "komisja",
      roles: "rola",
      track: "ścieżka",
      joinedSemester: "semestr_dołączenia",
      active: "aktywny",
    },
  },
  config: {
    sheet: "Konfiguracja",
    columns: {
      semester: "semestr",
      deadline: "deadline",
      superadmins: "superadmini",
      rootFolderId: "root_folder_id",
      clauseVersion: "wersja_klauzuli",
      // Osobne daty Świeżątek. Kolumny opcjonalne (OPTIONAL_COLUMNS).
      trialStart: "start_świeżątka",
      trialDeadline: "deadline_świeżątka",
    },
  },
  competencies: {
    sheet: "Kompetencje",
    columns: {
      id: "id",
      committee: "komisja",
      cluster: "klaster",
      name: "nazwa",
      method: "metoda",
      notes: "uwagi",
    },
  },
  quests: {
    sheet: "Questy",
    columns: {
      id: "id",
      committee: "komisja",
      order: "kolejność",
      title: "tytuł",
      prompt: "polecenie",
      // Lista części odpowiedzi po przecinku: TEKST, LINK, WYBÓR (np. "WYBÓR,TEKST").
      answerType: "typ_odpowiedzi",
      // Opcje dla części WYBÓR, rozdzielone znakiem |.
      options: "opcje",
      minutes: "czas_min",
      gradingMode: "tryb_oceny",
      competencyIds: "kompetencje_ids",
      active: "aktywny",
      // Zdjęcie z Dysku, film z YouTube albo inny link. Kolumny opcjonalne (OPTIONAL_COLUMNS).
      material: "materiał",
      materialAlt: "opis_materiału",
      // ŚWIEŻĄTKO = tylko dla Świeżątek, puste = dla wszystkich pozostałych.
      track: "ścieżka",
    },
  },
  // Pula wariantów do losowania. Notatka jest tylko dla oceniających.
  scenarios: {
    sheet: "Scenariusze",
    columns: {
      id: "id",
      questId: "quest_id",
      project: "projekt",
      message: "wiadomość",
      reviewNote: "notatka_dla_oceniających",
      active: "aktywny",
      material: "materiał",
      materialAlt: "opis_materiału",
    },
  },
  rubrics: {
    sheet: "Rubryki",
    columns: {
      questId: "quest_id",
      criterionId: "kryterium_id",
      criterion: "kryterium",
      level: "poziom",
      levelDescription: "opis_poziomu",
      weight: "waga",
    },
  },
  keys: {
    sheet: "Klucze",
    columns: {
      questId: "quest_id",
      position: "pozycja",
      correctAnswer: "poprawna_odpowiedź",
      points: "punkty",
    },
  },
  examples: {
    sheet: "Przykłady",
    columns: {
      questId: "quest_id",
      description: "opis",
      ref: "link_lub_file_id",
    },
  },
  knowledgeBank: {
    sheet: "BankWiedzy",
    columns: {
      id: "id",
      question: "pytanie",
      options: "opcje",
      correct: "poprawna",
      source: "źródło",
      tag: "tag",
    },
  },
  // Moduły e-learningowe tworzone przez superadmina (silnik modułów, etap 5a).
  modules: {
    sheet: "Moduły",
    columns: {
      id: "id",
      title: "tytuł",
      description: "opis",
      order: "kolejność",
      active: "aktywny",
    },
  },
  lessons: {
    sheet: "Lekcje",
    columns: {
      id: "id",
      moduleId: "moduł_id",
      order: "kolejność",
      title: "tytuł",
      minutes: "czas_min",
      active: "aktywny",
    },
  },
  // Typ: KARTA, WYBÓR, PRAWDA_FAŁSZ, SCENARIUSZ. Opcje rozdzielone znakiem |.
  steps: {
    sheet: "Kroki",
    columns: {
      lessonId: "lekcja_id",
      order: "kolejność",
      type: "typ",
      title: "tytuł",
      body: "treść",
      options: "opcje",
      correct: "poprawna",
      explanation: "wyjaśnienie",
      material: "materiał",
      materialAlt: "opis_materiału",
    },
  },
  submissions: {
    sheet: "Zgłoszenia",
    columns: {
      id: "id",
      email: "email",
      questId: "quest_id",
      semester: "semestr",
      confidenceBefore: "pewność_przed",
      answer: "odpowiedź",
      selfRatingAfter: "samoocena_po",
      status: "status",
      submittedAt: "submitted_at",
    },
  },
  ratings: {
    sheet: "Oceny",
    columns: {
      submissionId: "zgłoszenie_id",
      reviewerEmail: "reviewer_email",
      criterionId: "kryterium_id",
      level: "poziom",
      comment: "komentarz",
      ratedAt: "ocena_at",
      autoScore: "wynik_auto",
    },
  },
  declarations: {
    sheet: "Deklaracje",
    columns: {
      email: "email",
      competencyId: "kompetencja_id",
      experience: "doświadczenie",
      wantsToGrow: "chce_rozwijać",
      semester: "semestr",
    },
  },
  competencyResults: {
    sheet: "WynikiKompetencji",
    columns: {
      email: "email",
      competencyId: "kompetencja_id",
      level: "poziom",
      source: "źródło",
      avgConfidence: "pewność_śr",
      gap: "luka",
      semester: "semestr",
    },
  },
  // Dziennik zdarzeń grywalizacji. Tylko dopisywany (append), a punkty, seria
  // i postęp są wartościami pochodnymi. Dzięki temu nie ma wyścigów na licznikach.
  events: {
    sheet: "Zdarzenia",
    columns: {
      id: "id",
      email: "email",
      type: "typ",
      points: "punkty",
      at: "kiedy",
      meta: "meta",
    },
  },
  // Które odznaki już pokazano osobie (pop-in). Odznaki są wyliczane, tu tylko "pokazano".
  badges: {
    sheet: "Odznaki",
    columns: {
      email: "email",
      badgeId: "odznaka_id",
      shownAt: "pokazano_at",
    },
  },
  // Ankieta po ostatnim queście. Celowo bez e-maila i godziny (tylko dzień).
  feedback: {
    sheet: "Ankieta",
    columns: {
      semester: "semestr",
      committee: "komisja",
      day: "dzień",
      rating: "ocena",
      timeFit: "czas",
      comment: "co_zmienić",
    },
  },
  // Uwagi Członków Zarządu do treści. Tylko dopisywane: liczy się ostatnia decyzja osoby.
  // `target`: quest:ID, lesson:ID, competencies:KOMISJA albo committee:KOMISJA (pytania).
  contentNotes: {
    sheet: "Uwagi",
    columns: {
      id: "id",
      at: "kiedy",
      email: "email",
      target: "czego_dotyczy",
      verdict: "decyzja",
      text: "uwaga",
    },
  },
  log: {
    sheet: "Log",
    columns: {
      timestamp: "timestamp",
      email: "email",
      action: "akcja",
      object: "obiekt",
    },
  },
} as const;

export type TabKey = keyof typeof TABS;

/** Kolumny dodane później. Arkusz bez nich działa, a wartości są puste. Zawsze na końcu zakładki. */
export const OPTIONAL_COLUMNS: Partial<Record<TabKey, readonly string[]>> = {
  config: ["trialStart", "trialDeadline"],
  quests: ["material", "materialAlt", "track"],
  scenarios: ["material", "materialAlt"],
  steps: ["material", "materialAlt"],
};
export type Row<T extends TabKey> = {
  [K in keyof (typeof TABS)[T]["columns"]]: string;
};

export function headersOf(tab: TabKey): string[] {
  return Object.values(TABS[tab].columns);
}
