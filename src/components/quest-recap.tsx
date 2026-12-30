import { Flame } from "@/components/progress";

/** Dwie karty po oddaniu questa. Pokazują tylko postęp osoby, bez jakości pracy i porównań. */
export function QuestRecap({ submitted, total, streakDays }: { submitted: number; total: number; streakDays: number }) {
  return (
    <dl className="grid w-full grid-cols-2 gap-3">
      <div className="recap-in card flex flex-col gap-2 p-4" style={{ animationDelay: "250ms" }}>
        <dt className="text-sm font-semibold text-muted">Ścieżka</dt>
        <dd className="text-xl min-[360px]:text-2xl font-extrabold tabular-nums">
          {submitted} z {total}
        </dd>
        <div aria-hidden className="flex gap-1">
          {Array.from({ length: total }, (_, i) => (
            <span key={i} className={`h-2 flex-1 rounded-full ${i < submitted ? "bg-success" : "bg-line"}`} />
          ))}
        </div>
      </div>
      <div className="recap-in card flex flex-col gap-2 p-4" style={{ animationDelay: "400ms" }}>
        <dt className="text-sm font-semibold text-muted">Seria</dt>
        <dd className="flex items-center justify-center gap-1.5 whitespace-nowrap text-xl min-[360px]:text-2xl font-extrabold tabular-nums">
          <Flame className="h-6 w-6 shrink-0 text-streak" />
          {streakDays} {streakDays === 1 ? "dzień" : "dni"}
        </dd>
      </div>
    </dl>
  );
}
