"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { markBadgesSeenAction } from "@/app/actions";
import { BadgeIcon } from "@/components/badge-icon";
import { Mascot } from "@/components/mascot";
import { planPopups } from "@/lib/domain/badges";
import type { BadgeIcon as BadgeIconName } from "@/lib/domain/badges";

export interface UnseenBadge {
  id: string;
  name: string;
  hint: string;
  icon: BadgeIconName;
}

/**
 * Krótki pop-in po zdobyciu odznaki, raz na osobę. Do 3 nowych odznak pokazuje je po kolei,
 * więcej (np. zaraz po wdrożeniu) jedno podsumowanie z linkiem na kartę.
 */
export function BadgePopup({ unseen }: { unseen: UnseenBadge[] }) {
  const [plan] = useState(() => planPopups(unseen));
  const [index, setIndex] = useState(0);
  const [closed, setClosed] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const done = plan.kind === "none" || closed || (plan.kind === "single" && index >= plan.items.length);

  function close() {
    // Błąd zapisu nie blokuje zamknięcia: okno pojawi się znów przy następnej wizycie.
    if (plan.kind === "single") {
      const current = plan.items[index];
      void markBadgesSeenAction([current.id]);
      if (index + 1 >= plan.items.length) setClosed(true);
      else setIndex(index + 1);
    } else if (plan.kind === "summary") {
      void markBadgesSeenAction(unseen.map((b) => b.id));
      setClosed(true);
    }
  }

  useEffect(() => {
    if (!done) buttonRef.current?.focus();
  }, [done, index]);

  useEffect(() => {
    if (done) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, index]);

  if (done) return null;

  const current = plan.kind === "single" ? plan.items[index] : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="badge-popup-title"
        className="pop-in card flex w-full max-w-sm flex-col items-center gap-3 p-6 text-center"
      >
        <Mascot pose="swietuje" size={120} animated />
        {current ? (
          <>
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent/25 text-accent-deep">
              <BadgeIcon icon={current.icon} className="h-8 w-8" />
            </span>
            <h2 id="badge-popup-title" className="text-xl font-extrabold">
              Nowa odznaka: {current.name}
            </h2>
            <p className="text-sm text-muted">{current.hint}</p>
          </>
        ) : (
          <>
            <h2 id="badge-popup-title" className="text-xl font-extrabold">
              Masz już {unseen.length} odznak
            </h2>
            <Link href="/card" className="text-sm font-semibold underline underline-offset-4">
              Zobacz na karcie
            </Link>
          </>
        )}
        <button ref={buttonRef} type="button" className="btn w-full" onClick={close}>
          Super
        </button>
      </div>
    </div>
  );
}
