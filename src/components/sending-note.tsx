"use client";

import { useEffect, useState } from "react";
import { Mascot } from "@/components/mascot";
import { WAIT_LONG_MS, WAIT_VERY_LONG_MS, sendingNote } from "@/lib/content/waiting";

/** Nastukan na czas zapisu. Montuj tylko wtedy, gdy zapis trwa: czas liczy się od pojawienia. */
export function SendingNote({ label }: { label: string }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const timers = [WAIT_LONG_MS, WAIT_VERY_LONG_MS].map((ms) => setTimeout(() => setElapsed(ms), ms));
    return () => timers.forEach(clearTimeout);
  }, []);
  const note = sendingNote(elapsed, label);
  return (
    <div role="status" className="pop-in flex items-center gap-3">
      <Mascot pose={note.pose} size={88} priority animated />
      <p className="text-sm font-bold leading-snug">{note.text}</p>
    </div>
  );
}
