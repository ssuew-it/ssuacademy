import Link from "next/link";

/** Powrót na górze ekranu. Ten sam przycisk wszędzie, z polem dotyku co najmniej 44 px. */
export function BackLink({ href, children = "Strona główna" }: { href: string; children?: React.ReactNode }) {
  return (
    <Link href={href} className="btn-back">
      <svg viewBox="0 0 20 20" aria-hidden className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.75" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12.5 4.5 7 10l5.5 5.5" />
      </svg>
      {children}
    </Link>
  );
}
