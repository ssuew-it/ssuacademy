"use client";

import { useState, useTransition } from "react";
import { saveDeadlineAction, saveTrialDatesAction, sendTestMailAction } from "@/app/actions";

function Result({ result }: { result: { ok: boolean; text: string } | null }) {
  if (!result) return null;
  return (
    <p
      role={result.ok ? "status" : "alert"}
      className={`rounded-2xl px-4 py-3 text-sm font-semibold ${result.ok ? "bg-success-soft" : "border-2 border-red-200 bg-red-50 text-red-900"}`}
    >
      {result.text}
    </p>
  );
}

export function DeadlineForm({ current, min }: { current: string; min: string }) {
  const [value, setValue] = useState(current);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  // Po zapisie strona wraca z nowym terminem i formularz montuje się od nowa (key), a potwierdzeniem
  // jest zdanie nad polem.
  function save(deadline: string) {
    setError(null);
    startTransition(async () => {
      const res = await saveDeadlineAction({ deadline });
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        save(value);
      }}
    >
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Ostatni dzień na oddanie questów
        <input className="field" type="date" min={min} value={value} onChange={(e) => setValue(e.target.value)} required />
      </label>
      {error && <Result result={{ ok: false, text: error }} />}
      <button className="btn" disabled={pending || !value || value === current}>
        {pending ? "Zapisuję…" : "Zapisz termin"}
      </button>
      {current && (
        <button type="button" className="min-h-11 text-sm font-bold text-brand" disabled={pending} onClick={() => save("")}>
          Usuń termin
        </button>
      )}
    </form>
  );
}

/** Świeżątka zaczynają później, więc oprócz ostatniego dnia mają datę startu. */
export function TrialDatesForm({ start, deadline, min }: { start: string; deadline: string; min: string }) {
  const [from, setFrom] = useState(start);
  const [to, setTo] = useState(deadline);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function save(dates: { start: string; deadline: string }) {
    setError(null);
    startTransition(async () => {
      const res = await saveTrialDatesAction(dates);
      if (!res.ok) setError(res.error);
    });
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        save({ start: from, deadline: to });
      }}
    >
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Start
        <input className="field" type="date" value={from} onChange={(e) => setFrom(e.target.value)} required />
      </label>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Ostatni dzień na oddanie questów
        <input className="field" type="date" min={from > min ? from : min} value={to} onChange={(e) => setTo(e.target.value)} required />
      </label>
      {error && <Result result={{ ok: false, text: error }} />}
      <button className="btn" disabled={pending || !from || !to || (from === start && to === deadline)}>
        {pending ? "Zapisuję…" : "Zapisz daty"}
      </button>
      {(start || deadline) && (
        <button type="button" className="min-h-11 text-sm font-bold text-brand" disabled={pending} onClick={() => save({ start: "", deadline: "" })}>
          Usuń daty
        </button>
      )}
    </form>
  );
}

export function TestMailButton() {
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  return (
    <div className="flex flex-col gap-3">
      <button
        className="btn-quiet"
        disabled={pending}
        onClick={() => {
          setResult(null);
          startTransition(async () => {
            const res = await sendTestMailAction();
            setResult(res.ok ? { ok: true, text: `Wysłane na ${res.to}. Jeśli nie widzisz wiadomości, zajrzyj do spamu.` } : { ok: false, text: res.error });
          });
        }}
      >
        {pending ? "Wysyłam…" : "Wyślij wiadomość próbną do mnie"}
      </button>
      <Result result={result} />
    </div>
  );
}
