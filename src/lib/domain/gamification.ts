import { dayDiff, dayKey } from "./time.ts";

// Reguły grywalizacji. Wszystko jest funkcją zdarzeń (tabela Zdarzenia, tylko
// dopisywana), więc nie ma liczników do aktualizacji i nie ma wyścigów.
//
// Zasady projektowe (ustalone z właścicielem):
//  - punkty za KROKI, nie za jakość wyniku (to nie egzamin),
//  - brak rankingów, punkty widzi tylko uczestnik,
//  - seria bez kary: jedno "zamrożenie" darmowo, a przerwa nie zeruje postępu,
//  - jeden quest dziennie (cooldown) rozkłada pracę na ~tydzień.

export const EVENT_POINTS = {
  CONSENT: 10, // zgoda i start: "efekt wstępnego wypełnienia" paska
  CONFIDENCE: 5, // zadeklarowanie pewności przed questem
  SUBMIT: 20, // oddanie questa
  DECLARATIONS: 10, // deklaracje doświadczenia (Faza 4)
  KNOWLEDGE: 10, // dopitka wiedzy (Faza 4)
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

export interface StreakResult {
  /** Długość aktualnej serii dni (z uwzględnieniem zamrożenia). */
  current: number;
  /** Czy seria jest "żywa": dziś lub wczoraj była aktywność (albo zamrożenie ją ratuje). */
  alive: boolean;
  /** Czy dziś już była aktywność. */
  activeToday: boolean;
  /** Czy zamrożenie zostało zużyte do utrzymania serii. */
  freezeUsed: boolean;
}

/**
 * Seria dni z aktywnością. Jeden brakujący dzień w środku serii jest wybaczany
 * (zamrożenie), ale tylko raz. Dłuższa przerwa kończy serię, bez żadnej kary
 * dla postępu ani punktów.
 */
export function computeStreak(activityDays: string[], today: string): StreakResult {
  const days = [...new Set(activityDays)].sort().reverse(); // od najnowszego
  if (days.length === 0) {
    return { current: 0, alive: false, activeToday: false, freezeUsed: false };
  }

  const activeToday = days[0] === today;
  const gapFromToday = dayDiff(days[0], today);
  let freezeAvailable = true;
  let freezeUsed = false;

  // Seria jest żywa, jeśli ostatnia aktywność to dziś, wczoraj albo przedwczoraj
  // (przedwczoraj = zamrożenie pokrywa wczoraj).
  if (gapFromToday > 2) {
    return { current: 0, alive: false, activeToday: false, freezeUsed: false };
  }
  if (gapFromToday === 2) {
    freezeAvailable = false;
    freezeUsed = true;
  }

  let current = 1;
  for (let i = 1; i < days.length; i++) {
    const gap = dayDiff(days[i], days[i - 1]);
    if (gap === 1) {
      current++;
    } else if (gap === 2 && freezeAvailable) {
      freezeAvailable = false;
      freezeUsed = true;
      current++; // dzień zamrożony liczy się do serii, ale nie dodaje aktywności
      current++;
    } else {
      break;
    }
  }
  return { current, alive: true, activeToday, freezeUsed };
}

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
  if (total > 0 && submitted >= total) {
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
