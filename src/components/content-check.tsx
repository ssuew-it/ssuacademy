"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { saveContentNoteAction } from "@/app/actions";
import type { ReviewState, Verdict } from "@/lib/services/content-review";

export function VerdictBadge({ verdict }: { verdict: Verdict | null }) {
  if (verdict === "OK")
    return <span className="shrink-0 rounded-full bg-success-soft px-2.5 py-0.5 text-xs font-extrabold text-success">zatwierdzone</span>;
  if (verdict === "DO_POPRAWY")
    return <span className="shrink-0 rounded-full bg-accent px-2.5 py-0.5 text-xs font-extrabold text-accent-ink">do poprawy</span>;
  return <span className="shrink-0 rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-extrabold text-brand">do sprawdzenia</span>;
}

const DATE = new Intl.DateTimeFormat("pl-PL", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Warsaw" });

/** Decyzja przy jednej pozycji: zatwierdzenie jednym kliknięciem albo uwaga, co poprawić. */
export function ContentCheck({ target, label, review }: { target: string; label: string; review: ReviewState }) {
  const router = useRouter();
  const fieldId = useId();
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function send(verdict: Verdict) {
    setStatus(null);
    startTransition(async () => {
      const res = await saveContentNoteAction({ target, verdict, text: verdict === "OK" ? "" : text });
      if (!res.ok) return setStatus({ ok: false, text: res.error });
      setWriting(false);
      setText("");
      setStatus({ ok: true, text: verdict === "OK" ? "Zatwierdzone." : "Uwaga zapisana." });
      router.refresh();
    });
  }

  return (
    <div role="group" aria-label={`Twoja decyzja: ${label}`} className="flex flex-col gap-3">
      {writing ? (
        <div className="flex flex-col gap-2">
          <label htmlFor={fieldId} className="text-sm font-semibold">
            Co poprawić?
          </label>
          <textarea
            id={fieldId}
            autoFocus
            className="field min-h-28 resize-y"
            maxLength={3000}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn" disabled={pending || !text.trim()} onClick={() => send("DO_POPRAWY")}>
              {pending ? "Zapisuję…" : "Zapisz uwagę"}
            </button>
            <button type="button" className="btn-quiet" disabled={pending} onClick={() => setWriting(false)}>
              Anuluj
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-quiet" disabled={pending} onClick={() => send("OK")}>
            {pending ? "Zapisuję…" : "Zatwierdzam"}
          </button>
          <button type="button" className="btn-quiet" disabled={pending} onClick={() => setWriting(true)}>
            Do poprawy
          </button>
        </div>
      )}
      <p role={status && !status.ok ? "alert" : "status"} className={`text-sm font-semibold empty:hidden ${status?.ok ? "text-success" : "text-red-900"}`}>
        {status?.text}
      </p>
      {review.notes.length > 0 && (
        <ul className="flex flex-col gap-2 border-t-2 border-line pt-3 text-sm">
          {review.notes.map((n) => (
            <li key={n.id}>
              <span className="font-bold">{n.author}</span>{" "}
              <span className="text-muted">
                · {DATE.format(new Date(n.at))} · {n.verdict === "OK" ? "zatwierdza" : "do poprawy"}
              </span>
              {n.text && <p className="whitespace-pre-line break-words">{n.text}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
