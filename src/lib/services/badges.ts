import { authorize } from "../auth/authorize.ts";
import {
  BADGES,
  earnedBadgeIds,
  type BadgeContext,
  type BadgeIcon,
} from "../domain/badges.ts";
import { computeStreak } from "../domain/gamification.ts";
import { dayKey } from "../domain/time.ts";
import type { Repository } from "../repo/repository.ts";
import { loadLearnerState } from "./learn.ts";
import { loadParticipantContext } from "./participant.ts";

export interface BadgeView {
  id: string;
  name: string;
  hint: string;
  icon: BadgeIcon;
  scope: "platforma" | "matryca";
  earned: boolean;
  /** Zdobyta, ale jeszcze nie pokazana osobie (pop-in). */
  unseen: boolean;
}

export interface BadgeShelf {
  badges: BadgeView[];
  earnedCount: number;
  total: number;
  freezes: number;
}

// Odznaki są wyliczane ze zdarzeń. Zapis w tabeli Odznaki oznacza tylko "pokazano",
// ale pokazana odznaka jest zdobyta na stałe (nie znika po zmianie semestru).
async function compute(repo: Repository, email: string | null | undefined, now: Date) {
  const actor = await authorize(repo, email, { role: "learner" }, "badges");
  const ctx = await loadParticipantContext(repo, actor);
  const learn = await loadLearnerState(repo, actor);
  const streak = computeStreak(
    ctx.myEvents.map((e) => dayKey(e.at)),
    dayKey(now),
  );
  const badgeCtx: BadgeContext = {
    submitCount: ctx.myEvents.filter((e) => e.type === "SUBMIT").length,
    streak,
    ratedCount: [...ctx.mySubmissions.values()].filter((s) => ctx.ratedSubmissionIds.has(s.id)).length,
    committeeComplete: ctx.quests.length > 0 && ctx.quests.every((q) => ctx.mySubmissions.has(q.id)),
    lessonsDone: learn.doneLessonIds.size,
    moduleComplete: learn.catalog.modules.some((m) => m.lessons.every((l) => learn.doneLessonIds.has(l.id))),
  };
  // Zakładka Odznaki może jeszcze nie istnieć (wdrożenie przed `npm run setup:sheet`).
  // Wtedy odznaki liczymy ze zdarzeń, a strona główna i karta nie padają.
  const badgeRows = await repo.readAll("badges").catch((err) => {
    console.warn("[badges] brak zakładki Odznaki, uruchom npm run setup:sheet", err);
    return [];
  });
  const shownRows = badgeRows.filter((r) => r.email.toLowerCase() === actor.email);
  const shown = new Set(shownRows.map((r) => r.badgeId));
  const known = new Set(BADGES.map((b) => b.id));
  const earned = new Set([...earnedBadgeIds(badgeCtx), ...[...shown].filter((id) => known.has(id))]);
  return { actor, streak, earned, shown };
}

export async function getBadges(
  repo: Repository,
  email: string | null | undefined,
  now = new Date(),
): Promise<BadgeShelf> {
  const { streak, earned, shown } = await compute(repo, email, now);
  const badges = BADGES.map((b): BadgeView => ({
    id: b.id,
    name: b.name,
    hint: b.hint,
    icon: b.icon,
    scope: b.scope,
    earned: earned.has(b.id),
    unseen: earned.has(b.id) && !shown.has(b.id),
  }));
  return { badges, earnedCount: earned.size, total: BADGES.length, freezes: streak.freezes };
}

/** Zapisuje "pokazano" tylko dla odznak naprawdę zdobytych i jeszcze niepokazanych. */
export async function markBadgesSeen(
  repo: Repository,
  email: string | null | undefined,
  ids: string[],
  now = new Date(),
): Promise<{ marked: string[] }> {
  const { actor, earned, shown } = await compute(repo, email, now);
  const marked: string[] = [];
  for (const id of new Set(ids)) {
    if (!earned.has(id) || shown.has(id)) continue;
    await repo.append("badges", { email: actor.email, badgeId: id, shownAt: now.toISOString() });
    marked.push(id);
  }
  return { marked };
}
