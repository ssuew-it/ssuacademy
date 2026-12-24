import type { StreakResult } from "./streak.ts";
import { dayKey } from "./time.ts";

// Reguły grywalizacji. Wszystko jest funkcją zdarzeń (tabela Zdarzenia, tylko
// dopisywana), więc nie ma liczników do aktualizacji i nie ma wyścigów.
//
// Zasady projektowe (ustalone z właścicielem):
//  - punkty za KROKI, nie za jakość wyniku (to nie egzamin),
//  - brak rankingów, punkty widzi tylko uczestnik,
//  - seria bez kary: zamrożenia się zdobywa (co 7 dni serii), a przerwa nie zeruje postępu ani odznak,
//  - jeden quest dziennie (cooldown) rozkłada pracę na ~tydzień.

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
  | { state: "locked_order"; waitingFor: number }
  | { state: "locked_cooldown" };

/**
 * Stan questów według kolejności i cooldownu.
 * - quest odblokowuje się po oddaniu poprzedniego,
 * - w ciągu jednej doby kalendarzowej można oddać tylko jeden quest.
 */
export function questLocks(params: {
  orderedQuestIds: string[];
  submittedAt: Map<string, string>; // questId -> ISO oddania
  now: Date;
}): Map<string, QuestLock> {
  const { orderedQuestIds, submittedAt, now } = params;
  const today = dayKey(now);
  const submittedToday = [...submittedAt.values()].some((iso) => dayKey(iso) === today);

  const result = new Map<string, QuestLock>();
  let firstOpenAssigned = false;

  orderedQuestIds.forEach((id, index) => {
    if (submittedAt.has(id)) {
      result.set(id, { state: "done" });
      return;
    }
    if (firstOpenAssigned) {
      result.set(id, { state: "locked_order", waitingFor: index });
      return;
    }
    firstOpenAssigned = true;
    result.set(id, submittedToday ? { state: "locked_cooldown" } : { state: "open" });
  });
  return result;
}

export type Pose = "wita" | "mysli" | "swietuje" | "wspiera" | "spi" | "olsnienie";

/** Co mówi maskotka. Ton: luzacki, studencki, nigdy egzaminacyjny ani karzący. */
export function guideLine(ctx: {
  consented: boolean;
  submitted: number;
  total: number;
  streak: StreakResult;
  cooldownActive: boolean;
}): { pose: Pose; text: string } {
  const { consented, submitted, total, streak, cooldownActive } = ctx;

  if (!consented) {
    return {
      pose: "wita",
      text: "Cześć, jestem Nastukan! Kilka krótkich zadań i dostaniesz swoją kartę rozwoju. Bez stresu, to nie egzamin.",
    };
  }
  if (total === 0) {
    return { pose: "spi", text: "Tu jeszcze nic nie ma, questy dopiero powstają. Zajrzyj za jakiś czas." };
  }
  if (submitted >= total) {
    return {
      pose: "swietuje",
      text: "Wszystkie questy zrobione! Jesteś legendą. Karta rozwoju zaraz będzie gotowa.",
    };
  }
  if (cooldownActive) {
    return {
      pose: "spi",
      text: "Na dziś wystarczy. Mózg też musi się wyspać, wpadnij jutro po kolejny quest.",
    };
  }
  if (submitted === 0) {
    return {
      pose: "mysli",
      text: "Zaczynamy od pierwszego questa. Spokojnie, nie ma tu złych odpowiedzi, jest tylko ciekawość.",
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
    text: "Dobra robota! Kolejny quest czeka, kiedy tylko będziesz gotowy.",
  };
}
