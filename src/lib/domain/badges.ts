import type { StreakResult } from "./streak.ts";

// Odznaki to dane: lista definicji z regułą nad kontekstem osoby. Kolejne moduły
// platformy dopisują własne definicje (scope), nie ruszając silnika.
// Odznaki są trwałe i nigdy nie są odbierane (PRODUCT.md: postęp bez presji).

export type BadgeIcon = "star" | "flame" | "return" | "check" | "trophy";

export interface BadgeContext {
  /** Liczba zdarzeń typu SUBMIT (oddane questy). */
  submitCount: number;
  streak: Pick<StreakResult, "longest" | "comebacks">;
  /** Ile prac osoby ocenił reviewer. */
  ratedCount: number;
  /** Wszystkie questy Komisji oddane (min. 1 quest). */
  committeeComplete: boolean;
  /** Ukończone lekcje modułów (pierwsze ukończenia). */
  lessonsDone: number;
  /** Co najmniej jeden moduł ma wszystkie lekcje ukończone. */
  moduleComplete: boolean;
}

export interface BadgeDef {
  id: string;
  name: string;
  hint: string;
  icon: BadgeIcon;
  scope: "platforma" | "matryca";
  earned(ctx: BadgeContext): boolean;
}

export const STREAK_BADGE_DAYS = [3, 7, 14, 30, 60, 90, 120, 180] as const;

export const BADGES: BadgeDef[] = [
  {
    id: "first-step",
    name: "Pierwszy krok",
    hint: "Ukończ pierwszy quest",
    icon: "star",
    scope: "platforma",
    earned: (c) => c.submitCount >= 1,
  },
  ...STREAK_BADGE_DAYS.map(
    (n): BadgeDef => ({
      id: `streak-${n}`,
      name: `Seria ${n} dni`,
      hint: `${n} dni z rzędu`,
      icon: "flame",
      scope: "platforma",
      earned: (c) => c.streak.longest >= n,
    }),
  ),
  {
    id: "comeback",
    name: "Powrót",
    hint: "Wróć po przerwie trwającej co najmniej 3 dni",
    icon: "return",
    scope: "platforma",
    earned: (c) => c.streak.comebacks >= 1,
  },
  {
    id: "first-lesson",
    name: "Pierwsza lekcja",
    hint: "Ukończ pierwszą lekcję w module",
    icon: "star",
    scope: "platforma",
    earned: (c) => c.lessonsDone >= 1,
  },
  {
    id: "module-complete",
    name: "Moduł ukończony",
    hint: "Ukończ wszystkie lekcje jednego modułu",
    icon: "trophy",
    scope: "platforma",
    earned: (c) => c.moduleComplete,
  },
  {
    id: "first-rating",
    name: "Pierwsza ocena",
    hint: "Dostań pierwszą ocenę swojej pracy",
    icon: "check",
    scope: "matryca",
    earned: (c) => c.ratedCount >= 1,
  },
  {
    id: "committee-complete",
    name: "Komisja ukończona",
    hint: "Oddaj wszystkie questy swojej Komisji",
    icon: "trophy",
    scope: "matryca",
    earned: (c) => c.committeeComplete,
  },
];

export function earnedBadgeIds(ctx: BadgeContext): string[] {
  return BADGES.filter((b) => b.earned(ctx)).map((b) => b.id);
}

/** Powyżej tylu nowych odznak jedna wizyta pokazuje jedno podsumowanie zamiast kolejki okien. */
export const POPUP_SUMMARY_THRESHOLD = 3;

export type PopupPlan<T> =
  | { kind: "none" }
  | { kind: "single"; items: T[] }
  | { kind: "summary"; count: number };

export function planPopups<T>(unseen: T[]): PopupPlan<T> {
  if (unseen.length === 0) return { kind: "none" };
  if (unseen.length > POPUP_SUMMARY_THRESHOLD) return { kind: "summary", count: unseen.length };
  return { kind: "single", items: unseen };
}
