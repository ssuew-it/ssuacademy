import { FREEZE_CAP, FREEZE_EVERY, replayStreak, type StreakResult } from "./streak.ts";
import { addDays, dayDiff, weekdayIndex } from "./time.ts";

/** Ile tygodni pokazuje kalendarz, razem z bieżącym. Okno przesuwne, więc 1. dnia miesiąca nie jest pusty. */
export const CALENDAR_WEEKS = 5;

/** idle: dzień bez aktywności. Celowo bez "opuszczony", bo postęp ma być bez presji. */
export type DayState = "active" | "frozen" | "idle" | "future";

export interface CalendarDay {
  key: string;
  day: number;
  state: DayState;
  today: boolean;
}

/** Tygodnie od poniedziałku do niedzieli, ostatni zawiera dzisiejszy dzień. */
export function streakCalendar(activityDays: string[], today: string): CalendarDay[][] {
  const active = new Set(activityDays);
  const frozen = new Set(replayStreak(activityDays, today).frozenDays);
  const start = addDays(today, -weekdayIndex(today) - 7 * (CALENDAR_WEEKS - 1));
  return Array.from({ length: CALENDAR_WEEKS }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const key = addDays(start, w * 7 + d);
      const state: DayState = active.has(key)
        ? "active"
        : frozen.has(key)
          ? "frozen"
          : dayDiff(today, key) > 0
            ? "future"
            : "idle";
      return { key, day: Number(key.slice(8)), state, today: key === today };
    }),
  );
}

const daysText = (n: number) => (n === 1 ? "1 dzień" : `${n} dni`);

/** Jedno zdanie pod kalendarzem: co dalej z serią. */
export function streakHint(streak: StreakResult): string {
  if (!streak.alive) return "Seria zaczyna się od jednego questa albo lekcji. Może dziś?";
  if (!streak.activeToday && streak.freezeUsed) return "Zamrożenie uratowało wczorajszy dzień. Zrób coś dziś, a seria trwa dalej.";
  if (streak.freezes >= FREEZE_CAP) return `Masz pełny zapas zamrożeń (${FREEZE_CAP}). Każde ratuje serię, gdy wypadnie Ci jeden dzień.`;
  const left = FREEZE_EVERY - (streak.current % FREEZE_EVERY);
  return `Do kolejnego zamrożenia: ${daysText(left)} serii. Zamrożenie ratuje serię, gdy wypadnie Ci jeden dzień.`;
}
