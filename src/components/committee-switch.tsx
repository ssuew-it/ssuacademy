import Link from "next/link";
import { committeeName, withCommittee } from "@/lib/content/committees";
import type { CommitteeTab } from "@/lib/services/participant";

/** Przełącznik ścieżek dla osób w kilku Komisjach. Przy jednej Komisji nic nie pokazuje. */
export function CommitteeSwitch({ path, current, tabs }: { path: string; current: string; tabs: CommitteeTab[] }) {
  if (tabs.length < 2) return null;
  return (
    <nav aria-label="Twoje Komisje" className="grid grid-cols-2 gap-2">
      {tabs.map((t) => {
        const active = t.id === current;
        return (
          <Link
            key={t.id}
            href={withCommittee(path, t.id)}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-14 flex-col justify-center rounded-2xl border-2 px-4 py-2 text-sm font-bold ${
              active ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface"
            }`}
          >
            {committeeName(t.id)}
            <span className="text-xs font-semibold text-muted">
              {t.total === 0 ? "Questy w przygotowaniu" : `${t.submitted} z ${t.total} questów`}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
