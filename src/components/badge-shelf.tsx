import { BadgeIcon } from "@/components/badge-icon";
import type { BadgeShelf as Shelf } from "@/lib/services/badges";

/** Półka odznak na karcie. Stan zawsze tekstem ("Zdobyta" / "Jeszcze nie zdobyta"), bez liczników braków. */
export function BadgeShelf({ shelf }: { shelf: Shelf }) {
  return (
    <section className="flex flex-col gap-2.5" aria-labelledby="odznaki-naglowek">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="odznaki-naglowek" className="text-lg font-bold">
          Odznaki
        </h2>
        <span className="text-sm font-semibold text-muted">
          {shelf.earnedCount} z {shelf.total}
        </span>
      </div>
      <ul className="grid grid-cols-2 gap-2.5">
        {shelf.badges.map((b) => (
          <li
            key={b.id}
            className={`card flex flex-col gap-1 p-3 ${b.earned ? "" : "bg-surface/70"}`}
          >
            <span
              className={`flex h-10 w-10 items-center justify-center rounded-full ${
                b.earned ? "bg-accent/25 text-accent-deep" : "bg-line text-muted"
              }`}
            >
              <BadgeIcon icon={b.icon} />
            </span>
            <span className="text-sm font-bold leading-tight">{b.name}</span>
            <span className="text-xs text-muted">{b.earned ? "Zdobyta" : b.hint}</span>
            <span className="text-xs font-semibold">{b.earned ? "" : "Jeszcze nie zdobyta"}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
