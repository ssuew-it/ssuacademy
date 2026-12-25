import { addDays, dayDiff } from "./time.ts";

// Seria dni z zdobywanymi zamrożeniami. Wszystko wynika z listy dni aktywności
// (przechodzimy ją chronologicznie), więc nie ma liczników do aktualizacji.

/** Co ile dni serii dostajesz jedno zamrożenie. */
export const FREEZE_EVERY = 7;
/** Maksymalny zapas zamrożeń. */
export const FREEZE_CAP = 2;
/** Tyle dni bez aktywności (dayDiff >= COMEBACK_GAP) to przerwa, po której powrót jest odznaką. */
const COMEBACK_GAP = 4;

export interface StreakResult {
  /** Długość aktualnej serii dni (z zamrożonymi dniami); 0, gdy seria jest martwa. */
  current: number;
  /** Seria żyje: dziś lub wczoraj była aktywność, albo zamrożenie pokrywa wczoraj. */
  alive: boolean;
  /** Czy dziś już była aktywność. */
  activeToday: boolean;
  /** Ostatnia luka przed ostatnią aktywnością (lub dzisiejsza, oczekująca) została pokryta zamrożeniem. */
  freezeUsed: boolean;
  /** Zapas zamrożeń (po uwzględnieniu zamrożenia oczekującego na dziś). */
  freezes: number;
  /** Najdłuższa seria w historii. */
  longest: number;
  /** Ile razy wrócono po przerwie co najmniej 3 dni bez aktywności. */
  comebacks: number;
  /** Dni bez aktywności uratowane zamrożeniem (z oczekującym na dziś włącznie). */
  frozenDays: string[];
}

export function replayStreak(activityDays: string[], today: string): StreakResult {
  const days = [...new Set(activityDays)].sort();
  if (days.length === 0) {
    return { current: 0, alive: false, activeToday: false, freezeUsed: false, freezes: 0, longest: 0, comebacks: 0, frozenDays: [] };
  }

  let run = 0;
  let freezes = 0;
  let longest = 0;
  let comebacks = 0;
  let lastGapFrozen = false;
  const frozenDays: string[] = [];

  const grow = (to: number) => {
    for (let m = run + 1; m <= to; m++) {
      if (m % FREEZE_EVERY === 0) freezes = Math.min(FREEZE_CAP, freezes + 1);
    }
    run = to;
    longest = Math.max(longest, run);
  };

  days.forEach((day, i) => {
    if (i === 0) {
      grow(1);
      return;
    }
    const gap = dayDiff(days[i - 1], day);
    if (gap === 1) {
      lastGapFrozen = false;
      grow(run + 1);
    } else if (gap === 2 && freezes > 0) {
      freezes--;
      frozenDays.push(addDays(day, -1));
      lastGapFrozen = true;
      grow(run + 2);
    } else {
      lastGapFrozen = false;
      if (gap >= COMEBACK_GAP) comebacks++;
      run = 0;
      grow(1);
    }
  });

  const last = days[days.length - 1];
  const gapToday = dayDiff(last, today);
  const activeToday = last === today;

  if (gapToday <= 1) {
    return { current: run, alive: true, activeToday, freezeUsed: lastGapFrozen, freezes, longest, comebacks, frozenDays };
  }
  if (gapToday === 2 && freezes > 0) {
    return { current: run, alive: true, activeToday: false, freezeUsed: true, freezes: freezes - 1, longest, comebacks, frozenDays: [...frozenDays, addDays(today, -1)] };
  }
  return { current: 0, alive: false, activeToday: false, freezeUsed: false, freezes, longest, comebacks, frozenDays };
}
