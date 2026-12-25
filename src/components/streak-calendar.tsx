import { Snowflake } from "@/components/progress";
import { CALENDAR_WEEKS, streakHint, type CalendarDay, type DayState } from "@/lib/domain/streak-calendar";
import type { StreakResult } from "@/lib/domain/streak";

const WEEKDAYS = [
  ["pn", "poniedziałek"],
  ["wt", "wtorek"],
  ["śr", "środa"],
  ["cz", "czwartek"],
  ["pt", "piątek"],
  ["sb", "sobota"],
  ["nd", "niedziela"],
] as const;

const STATE_TEXT: Record<DayState, string> = {
  active: "aktywność",
  frozen: "uratowany zamrożeniem",
  idle: "bez aktywności",
  future: "przed Tobą",
};

const CELL: Record<DayState, string> = {
  active: "bg-[#c2410c] font-extrabold text-white",
  frozen: "border-2 border-brand/40 bg-brand-soft font-extrabold text-brand",
  idle: "bg-line/60 font-semibold text-muted",
  future: "font-semibold text-muted",
};

const longDate = new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "long", timeZone: "UTC" });

const daysText = (n: number) => (n === 1 ? "1 dzień" : `${n} dni`);

/** Kalendarz serii na karcie. Stan dnia ma kształt i tekst dla czytnika, nie tylko kolor. */
export function StreakCalendar({ weeks, streak }: { weeks: CalendarDay[][]; streak: StreakResult }) {
  const current = streak.alive ? streak.current : 0;
  return (
    <section id="seria" className="flex scroll-mt-20 flex-col gap-2.5" aria-labelledby="seria-naglowek">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="seria-naglowek" className="text-lg font-bold">
          Twoja seria: {daysText(current)}
        </h2>
        {streak.longest > 0 && (
          <span className="shrink-0 text-sm font-semibold text-muted">Rekord: {daysText(streak.longest)}</span>
        )}
      </div>
      <div className="card flex flex-col gap-3 p-4">
        <table className="w-full table-fixed border-separate border-spacing-y-1 text-center text-sm">
          <caption className="sr-only">Ostatnie {CALENDAR_WEEKS} tygodni</caption>
          <thead>
            <tr>
              {WEEKDAYS.map(([short, long]) => (
                <th key={short} scope="col" abbr={long} className="text-xs font-bold text-muted">
                  {short}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0].key}>
                {week.map((d) => (
                  <td key={d.key} className="p-0" aria-current={d.today ? "date" : undefined}>
                    <span
                      className={`relative mx-auto grid h-9 w-9 place-items-center rounded-full tabular-nums ${CELL[d.state]} ${
                        d.today ? "outline-2 outline-offset-2 outline-brand" : ""
                      }`}
                    >
                      <span aria-hidden>{d.day}</span>
                      <span className="sr-only">
                        {longDate.format(new Date(`${d.key}T00:00:00Z`))}
                        {d.today ? ", dziś" : ""}: {STATE_TEXT[d.state]}
                      </span>
                      {d.state === "frozen" && (
                        <span className="absolute -right-1.5 -top-1.5 rounded-full bg-surface p-0.5">
                          <Snowflake className="h-3.5 w-3.5" />
                        </span>
                      )}
                    </span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <ul aria-hidden className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-muted">
          <li className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-[#c2410c]" /> aktywność
          </li>
          <li className="flex items-center gap-1.5">
            <Snowflake className="h-3.5 w-3.5 text-brand" /> zamrożenie
          </li>
          <li className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full border-2 border-brand" /> dziś
          </li>
        </ul>
        <p className="text-sm">{streakHint(streak)}</p>
      </div>
    </section>
  );
}
