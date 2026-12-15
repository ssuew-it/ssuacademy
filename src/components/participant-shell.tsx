import { AccountMenu } from "@/components/account-menu";
import { BottomNav } from "@/components/bottom-nav";
import { CountUp } from "@/components/count-up";
import { Sky } from "@/components/sky";
import { Flame, Heart, Snowflake, Star } from "@/components/progress";
import type { ShellStats } from "@/lib/services/participant";

// Szkielet uczestnika: górny pasek (seria, punkty, postęp) i dolna nawigacja.
// Renderowany wewnątrz <main> strony, dlatego pasek wychodzi poza jego padding.
/** Tło i dolna nawigacja. Nie zależą od danych, więc strony mogą je trzymać poza <Suspense>. */
export function ParticipantChrome() {
  return (
    <>
      <Sky />
      <BottomNav />
    </>
  );
}

export function ParticipantShell({
  stats,
  chrome = true,
  progressLabel = "Postęp w questach",
  children,
}: {
  stats: ShellStats;
  progressLabel?: string;
  /** false, gdy strona renderuje <ParticipantChrome /> sama, poza Suspense. */
  chrome?: boolean;
  children: React.ReactNode;
}) {
  const pct = Math.round(Math.max(0, Math.min(1, stats.progress || 0)) * 100);
  const streak = stats.streak.alive ? stats.streak.current : 0;
  return (
    <>
      {chrome && <Sky />}
      <header className="sticky top-0 z-20 -mx-4 -mt-6 flex items-center gap-2.5 border-b-2 border-line bg-surface/95 px-4 py-1.5">
        <AccountMenu />
        <span
          className="flex shrink-0 items-center gap-1 font-extrabold tabular-nums"
          aria-label={`Seria: ${streak} ${streak === 1 ? "dzień" : "dni"}`}
        >
          <Flame className={`h-6 w-6 ${stats.streak.alive ? "streak-pulse text-streak" : "text-muted"}`} />
          {streak}
        </span>
        <span
          className={`flex shrink-0 items-center gap-1 font-extrabold tabular-nums ${stats.streak.freezes > 0 ? "text-brand" : "text-muted"}`}
          aria-label={`Zamrożenia: ${stats.streak.freezes}`}
        >
          <Snowflake className="h-5 w-5" />
          {stats.streak.freezes}
        </span>
        {stats.hearts && (
          <span
            className={`flex shrink-0 items-center gap-1 font-extrabold tabular-nums ${stats.hearts.hearts > 0 ? "text-red-600" : "text-muted"}`}
            aria-label={`Serduszka: ${stats.hearts.hearts} z ${stats.hearts.max}`}
          >
            <Heart className="h-5 w-5" />
            {stats.hearts.hearts}
          </span>
        )}
        <div
          role="progressbar"
          aria-label={progressLabel}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="h-3.5 min-w-0 flex-1 overflow-hidden rounded-full bg-line"
        >
          <div
            className="h-full rounded-full bg-accent shadow-[inset_0_-3px_0_0_rgb(0_0_0/0.12)] transition-[width] duration-700 ease-out motion-reduce:transition-none"
            style={{ width: `${pct}%` }}
          />
        </div>
        <span
          className="flex shrink-0 items-center gap-1 font-extrabold tabular-nums"
          aria-label={`Punkty: ${stats.points}`}
        >
          <Star className="h-6 w-6 text-accent-deep" />
          <CountUp value={stats.points} animateInitial={false} />
        </span>
      </header>
      {children}
      {chrome && <BottomNav />}
    </>
  );
}
