"use client";

import { useEffect } from "react";
import { Mascot } from "@/components/mascot";

// Spokojny ekran na niespodziewany błąd serwera (np. chwilowy kłopot z dostępem do arkusza
// tuż po wdrożeniu). Ta wersja Next.js daje `retry` (pobranie i render od nowa).
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 px-4 py-10 text-center">
      <Mascot pose="wspiera" size={160} />
      <h1 className="text-2xl font-extrabold">Nastukan się zaciął</h1>
      <p className="text-muted">
        To nie Twoja wina, a Twoje odpowiedzi są bezpieczne. Spróbuj jeszcze raz, zwykle wystarczy chwila.
      </p>
      <button type="button" className="btn" onClick={() => retry()}>
        Spróbuj ponownie
      </button>
    </main>
  );
}
