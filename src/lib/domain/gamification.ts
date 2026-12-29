import type { PoseId } from "../mascot-assets.ts";
import type { StreakResult } from "./streak.ts";

// Reguły grywalizacji. Wszystko jest funkcją zdarzeń (tabela Zdarzenia, tylko
// dopisywana), więc nie ma liczników do aktualizacji i nie ma wyścigów.
//
// Zasady projektowe (ustalone z właścicielem):
//  - punkty za KROKI, nie za jakość wyniku (to nie egzamin),
//  - brak rankingów, punkty widzi tylko uczestnik,
//  - seria bez kary: zamrożenia się zdobywa (co 7 dni serii), a przerwa nie zeruje postępu ani odznak,
//  - bez limitu dziennego: całą matrycę można (i najlepiej) zrobić za jednym razem.

export const EVENT_POINTS = {
  CONSENT: 10, // zgoda i start: "efekt wstępnego wypełnienia" paska
  CONFIDENCE: 5, // zadeklarowanie pewności przed questem
  SUBMIT: 20, // oddanie questa
  DECLARATIONS: 10, // deklaracje doświadczenia (Faza 4)
  KNOWLEDGE: 10, // dopitka wiedzy (Faza 4)
  SURVEY: 10, // ankieta po ostatnim queście, raz na semestr
  LESSON_DONE: 15, // pierwsze ukończenie lekcji modułu (powtórki bez punktów)
} as const;

export type EventType = keyof typeof EVENT_POINTS;

export interface GameEvent {
  type: string;
  points: number;
  at: string; // ISO
}

export function totalPoints(events: GameEvent[]): number {
  return events.reduce((sum, e) => sum + (Number.isFinite(e.points) ? e.points : 0), 0);
}

export { replayStreak as computeStreak } from "./streak.ts";
export type { StreakResult } from "./streak.ts";

/** Postęp 0..1 z efektem wstępnego wypełnienia: zgoda liczy się jako 1 krok. */
export function progressRatio(params: {
  consented: boolean;
  submitted: number;
  total: number;
}): number {
  const steps = params.total + 1;
  const done = (params.consented ? 1 : 0) + params.submitted;
  return Math.min(1, done / steps);
}

export type QuestLock =
  | { state: "done" }
  | { state: "open" }
  | { state: "locked_order"; waitingFor: number };

/**
 * Stan questów według kolejności: quest odblokowuje się od razu po oddaniu poprzedniego.
 */
export function questLocks(params: {
  orderedQuestIds: string[];
  submittedIds: ReadonlySet<string>;
}): Map<string, QuestLock> {
  const { orderedQuestIds, submittedIds } = params;
  const result = new Map<string, QuestLock>();
  let firstOpenAssigned = false;

  orderedQuestIds.forEach((id, index) => {
    if (submittedIds.has(id)) {
      result.set(id, { state: "done" });
      return;
    }
    if (firstOpenAssigned) {
      result.set(id, { state: "locked_order", waitingFor: index });
      return;
    }
    firstOpenAssigned = true;
    result.set(id, { state: "open" });
  });
  return result;
}

export type Pose = PoseId;

/** Co mówi maskotka. Ton: luzacki, studencki, nigdy egzaminacyjny ani karzący. */
export function guideLine(ctx: {
  consented: boolean;
  submitted: number;
  total: number;
  streak: StreakResult;
  /** Questy tej osoby mają datę startu, która jeszcze nie nadeszła. */
  waiting?: boolean;
}): { pose: Pose; text: string } {
  const { consented, submitted, total, streak, waiting } = ctx;

  if (!consented) {
    return {
      pose: "wita",
      text: "Cześć, jestem Nastukan! To nie egzamin. Zrobisz kilka krótkich zadań, a ja złożę z nich Twoją kartę rozwoju.",
    };
  }
  if (waiting) {
    return { pose: "wspiera", text: "Do startu questów zostało trochę czasu. Możesz się rozejrzeć i zrobić pierwszą lekcję w nauce." };
  }
  if (total === 0) {
    return { pose: "spi", text: "Questy dla tej Komisji dopiero powstają, więc na razie drzemię. Zajrzyj za jakiś czas." };
  }
  if (submitted >= total) {
    return {
      pose: "swietuje",
      text: "To były wszystkie questy! Karta rozwoju wypełni się, gdy przyjdą oceny.",
    };
  }
  if (submitted === 0) {
    return {
      pose: "mysli",
      text: "Pierwszy quest jest już otwarty. Zrób sobie herbatę i zaczynamy.",
    };
  }
  if (streak.alive && streak.freezeUsed) {
    return { pose: "wspiera", text: "Zamroziłem Ci serię, jesteś na bieżąco." };
  }
  if (streak.alive && streak.current >= 3) {
    return {
      pose: "olsnienie",
      text: `Seria ${streak.current} dni! Masz to w małym palcu skrzydła.`,
    };
  }
  return {
    pose: "wspiera",
    text: "Jeden z głowy! Następny jest już otwarty.",
  };
}
