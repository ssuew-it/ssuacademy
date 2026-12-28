"use client";

import { useEffect, useState } from "react";
import { LoopingMascot } from "@/components/looping-mascot";
import { errorNote } from "@/lib/content/waiting";

// Spokojny ekran na niespodziewany błąd serwera (np. chwilowy kłopot z dostępem do arkusza
// tuż po wdrożeniu). Ta wersja Next.js daje `retry` (pobranie i render od nowa).

// Nieudana próba montuje ten ekran od nowa, więc licznik musi żyć poza komponentem.
// Po dwóch minutach spokoju liczymy od zera.
let tries = { count: 0, at: 0 };
const FORGET_MS = 120_000;

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const [failed] = useState(() => (Date.now() - tries.at < FORGET_MS ? tries.count : 0));
  const [trying, setTrying] = useState(false);

  useEffect(() => {
    console.error(error);
  }, [error]);

  // Gdy próba nie zmieni ekranu, przycisk ma wrócić.
  useEffect(() => {
    if (!trying) return;
    const t = setTimeout(() => setTrying(false), 8_000);
    return () => clearTimeout(t);
  }, [trying]);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 px-4 py-10 text-center">
      <LoopingMascot pose="oddech" size={190} />
      <h1 className="text-2xl font-extrabold">Nastukan się zaciął</h1>
      <p role="status" className="text-muted">
        {errorNote(failed)}
      </p>
      <button
        type="button"
        className="btn"
        disabled={trying}
        onClick={() => {
          tries = { count: failed + 1, at: Date.now() };
          setTrying(true);
          retry();
        }}
      >
        {trying ? "Próbuję…" : "Spróbuj ponownie"}
      </button>
    </main>
  );
}
