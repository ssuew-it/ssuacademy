import Link from "next/link";
import { decide, type Actor } from "@/lib/auth/authorize";

export interface StaffAccess {
  review: boolean;
  content: boolean;
  members: boolean;
  heatmap: boolean;
  superadmin: boolean;
}

export function staffAccess(actor: Actor): StaffAccess {
  const review = actor.isSuperadmin || actor.reviewerOf.length > 0;
  return {
    review,
    content: decide(actor, { role: "content" }).ok,
    members: actor.isSuperadmin || actor.isLead,
    heatmap: actor.isSuperadmin || actor.isLead,
    superadmin: actor.isSuperadmin,
  };
}

/** Skróty dla osób, które oceniają, sprawdzają treści albo prowadzą Komisję. Uczestnik nic tu nie widzi. */
export function StaffLinks({ access }: { access: StaffAccess }) {
  const links = [
    access.content && { href: "/content", label: "Sprawdź treści" },
    access.review && { href: "/review", label: "Oceń zgłoszenia" },
    access.members && { href: "/members", label: "Osoby w Komisji" },
    access.heatmap && { href: "/heatmap", label: "Heatmapa Komisji" },
    access.superadmin && { href: "/admin/progress", label: "Postęp pilotażu" },
    access.superadmin && { href: "/admin/settings", label: "Termin i poczta" },
  ].filter((l) => l !== false);
  if (links.length === 0) return null;
  return (
    <nav aria-label="Strefa Zarządu" className="card flex w-full flex-col gap-3 p-4 text-left">
      <h2 className="text-lg font-extrabold">{access.members ? "Strefa Zarządu" : "Pomagasz w ocenianiu"}</h2>
      <div className="grid gap-2 min-[380px]:grid-cols-2">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="btn-quiet text-center text-sm">
            {l.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
