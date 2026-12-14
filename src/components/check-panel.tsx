import Link from "next/link";
import { CountUp } from "@/components/count-up";
import { Guide } from "@/components/guide";
import type { Pose } from "@/components/mascot";

/** Panel wyniku wysuwany od dołu po oddaniu questa. Zielony, a przy ocenie rubryką neutralny. */
export function CheckPanel({
  points,
  awaitingReview,
  guide,
  href,
}: {
  points: number;
  awaitingReview: boolean;
  guide: { pose: Pose; text: string };
  href: string;
}) {
  return (
    <div
      className={`slide-up fixed inset-x-0 bottom-0 z-40 border-t-2 pb-[max(1rem,env(safe-area-inset-bottom))] ${
        awaitingReview ? "border-line bg-brand-soft" : "border-success bg-success-soft"
      }`}
    >
      <div className="mx-auto flex max-w-md flex-col gap-3 px-4 pt-4">
        <Guide pose={guide.pose} text={guide.text} size={72} animated />
        <div>
          <p className="text-xl font-extrabold">+<CountUp value={points} /> punktów</p>
          {awaitingReview && (
            <p className="text-sm font-semibold text-muted">Czeka na ocenę reviewera</p>
          )}
        </div>
        <Link href={href} className="btn">
          Dalej
        </Link>
      </div>
    </div>
  );
}
