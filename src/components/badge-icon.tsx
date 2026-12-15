import type { BadgeIcon as BadgeIconName } from "@/lib/domain/badges";
import { Flame, Star } from "@/components/progress";

/** Ikona odznaki. Dekoracyjna (aria-hidden): nazwę i stan podaje tekst obok. */
export function BadgeIcon({ icon, className = "h-7 w-7" }: { icon: BadgeIconName; className?: string }) {
  if (icon === "flame") return <Flame className={className} />;
  if (icon === "star") return <Star className={className} />;
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icon === "return" && <path d="M4 12a8 8 0 1 0 3-6.2M4 4v4h4" />}
      {icon === "check" && <path d="m5 12.5 4.5 4.5L19 7.5" />}
      {icon === "trophy" && (
        <path d="M8 4h8v5a4 4 0 0 1-8 0V4ZM8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3M12 13v4M8.5 20h7" />
      )}
    </svg>
  );
}
