"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CODE_STARTUP_MS, CODE_TIMEOUT_MS, runnerDocument, type CodeTest, type RunResult } from "@/lib/domain/code-runner";

/** Uruchamia kod w ukrytej ramce z sandboxem. `frame` trzeba wyrenderować raz na ekranie. */
export function useCodeRunner() {
  const [running, setRunning] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  const run = useRef(0);
  const stop = useRef<(() => void) | null>(null);
  const doc = useMemo(() => runnerDocument(), []);

  useEffect(() => () => stop.current?.(), []);

  function start(code: string, tests: CodeTest[], onResult: (r: RunResult) => void) {
    stop.current?.();
    const id = ++run.current;
    setRunning(true);

    function finish(r: RunResult) {
      stop.current?.();
      setRunning(false);
      onResult(r);
    }
    function onMessage(e: MessageEvent) {
      if (e.source !== frame.current?.contentWindow || e.data?.id !== id) return;
      finish(e.data as RunResult);
    }
    // Zapas na wypadek, gdyby sama ramka nie odpowiedziała.
    const timer = setTimeout(() => finish({ error: "Kod się nie uruchomił. Spróbuj jeszcze raz.", tests: [], logs: [] }), CODE_STARTUP_MS + CODE_TIMEOUT_MS + 1000);
    window.addEventListener("message", onMessage);
    stop.current = () => {
      clearTimeout(timer);
      window.removeEventListener("message", onMessage);
      stop.current = null;
    };
    // Ramka z sandboxem ma pusty origin, więc nie da się podać konkretnego adresata.
    frame.current?.contentWindow?.postMessage({ id, code, tests }, "*");
  }

  return { running, start, frame: <iframe ref={frame} hidden sandbox="allow-scripts" srcDoc={doc} title="Uruchamianie kodu" /> };
}

/** Błąd z przeglądarki z podpowiedzią po polsku. */
export function CodeError({ error }: { error: string }) {
  return (
    <p className="break-words text-sm font-semibold text-red-900">
      {error.startsWith("SyntaxError") && "Komputer nie rozumie zapisu. Sprawdź nawiasy, przecinki i cudzysłowy. "}
      {error.startsWith("ReferenceError") && "Używasz nazwy, której komputer nie zna. Sprawdź, czy nie ma w niej literówki. "}
      {error}
    </p>
  );
}
