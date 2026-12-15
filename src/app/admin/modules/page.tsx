import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { setupModuleTabsAction } from "@/app/actions";
import { LoadingState } from "@/components/loading-state";
import { ForbiddenError } from "@/lib/auth/authorize";
import { getRepository } from "@/lib/repo";
import { getSessionEmail } from "@/lib/session";
import { getCatalogReport } from "@/lib/services/learn";

export default function AdminModulesPage({ searchParams }: { searchParams: Promise<{ setup?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 pb-10 pt-6">
      <Suspense fallback={<LoadingState text="Sprawdzam moduły…" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Content({ searchParams }: { searchParams: Promise<{ setup?: string }> }) {
  const { setup } = await searchParams;
  const email = await getSessionEmail();
  if (!email) redirect("/");

  let report: Awaited<ReturnType<typeof getCatalogReport>>;
  try {
    report = await getCatalogReport(getRepository(), email);
  } catch (err) {
    if (err instanceof ForbiddenError) redirect("/");
    throw err;
  }
  const sheetId = process.env.SPREADSHEET_ID;
  const errors = report.issues.filter((i) => i.level === "error");
  const warnings = report.issues.filter((i) => i.level === "warning");

  return (
    <>
      <header className="flex flex-col gap-1">
        <Link href="/learn" className="text-sm font-semibold text-muted underline underline-offset-4">
          Nauka
        </Link>
        <h1 className="text-3xl font-extrabold tracking-tight">Moduły: sprawdzenie treści</h1>
        <p className="text-sm text-muted">
          Treść edytujesz w arkuszu (zakładki Moduły, Lekcje, Kroki). Zmiany są widoczne po kilkunastu sekundach.
          Lekcja z błędem jest ukryta przed uczestnikami.
          {sheetId && (
            <>
              {" "}
              <a className="font-semibold underline underline-offset-4" href={`https://docs.google.com/spreadsheets/d/${sheetId}`} target="_blank" rel="noreferrer">
                Otwórz arkusz
              </a>
            </>
          )}
        </p>
      </header>

      {setup && <SetupNotice code={setup} />}

      {report.missingTabs.length === 0 && report.catalog.modules.length === 0 && (
        <section aria-label="Pusty arkusz" className="card flex flex-col gap-2 p-4">
          <h2 className="text-lg font-extrabold">Zakładki są gotowe, brakuje treści</h2>
          <p className="text-sm text-muted">
            Dodaj pierwszy wiersz w zakładce <b>Moduły</b>, potem lekcje w <b>Lekcje</b> i kroki w <b>Kroki</b>
            (opis kolumn w RUNBOOK, sekcja 6a). Zmiany widać tu po kilkunastu sekundach.
          </p>
        </section>
      )}

      {(report.missingTabs.length > 0 || report.catalog.modules.length === 0) && (
        <section aria-label="Przygotowanie arkusza" className="card flex flex-col gap-3 p-4">
          <h2 className="text-lg font-extrabold">
            {report.missingTabs.length > 0 ? "Brakuje zakładek w arkuszu" : "Naprawa nagłówków zakładek"}
          </h2>
          <p className="text-sm text-muted">
            {report.missingTabs.length > 0
              ? "Nie widzę zakładek: Moduły, Lekcje, Kroki. Przycisk utworzy je razem z nagłówkami."
              : "Użyj tylko, gdy zakładki istnieją, ale nie widać w nich nagłówków. Przycisk wpisze brakujące nagłówki."}{" "}
            Nic nie nadpisuje i można go klikać wielokrotnie.
          </p>
          <form action={setupModuleTabsAction}>
            <button className="btn">Przygotuj zakładki w arkuszu</button>
          </form>
        </section>
      )}

      <section aria-label="Błędy i ostrzeżenia" className="flex flex-col gap-2">
        <h2 className="text-lg font-extrabold">
          Błędy: {errors.length} · Ostrzeżenia: {warnings.length}
        </h2>
        {report.issues.length === 0 && <p className="card p-4 text-sm font-semibold text-success">Wszystko w porządku.</p>}
        <ul className="flex flex-col gap-2">
          {report.issues.map((i, n) => (
            <li
              key={n}
              className={`rounded-2xl border-2 px-4 py-3 text-sm ${i.level === "error" ? "border-red-200 bg-red-50 text-red-900" : "border-line bg-brand-soft"}`}
            >
              <span className="font-extrabold">{i.level === "error" ? "Błąd" : "Uwaga"}</span> · {i.where}: {i.message}
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Widoczne moduły" className="flex flex-col gap-3">
        <h2 className="text-lg font-extrabold">Moduły i lekcje</h2>
        <p className="text-sm text-muted">Szkice (aktywny = FALSE) widzisz tylko tutaj. Uczestnicy ich nie widzą, a podgląd działa. Gdy treść jest gotowa, ustaw w arkuszu aktywny na TRUE.</p>
        {report.catalog.modules.length === 0 && <p className="card p-4 text-sm text-muted">Brak poprawnych modułów.</p>}
        {report.catalog.modules.map((m) => (
          <div key={m.id} className="card flex flex-col gap-2 p-4">
            <p className="font-extrabold">
              {m.title} <span className="text-xs font-semibold text-muted">({m.id})</span>
              <Draft on={!m.active} />
            </p>
            <ul className="flex flex-col gap-1.5">
              {m.lessons.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 text-sm">
                  <span>
                    {l.title} <Draft on={!l.active} /> <span className="text-xs text-muted">· {l.steps.length} kroków, {l.questions} pytań</span>
                  </span>
                  <Link href={`/lesson/${encodeURIComponent(l.id)}?preview=1`} className="shrink-0 font-semibold underline underline-offset-4">
                    Podgląd
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </>
  );
}

const TAB_NAME: Record<string, string> = { modules: "Moduły", lessons: "Lekcje", steps: "Kroki" };
const RESULT_NAME: Record<string, string> = { created: "utworzona", headers: "dopisano nagłówki", exists: "już była gotowa" };

function SetupNotice({ code }: { code: string }) {
  if (code === "quota")
    return (
      <p role="alert" className="rounded-2xl border-2 border-accent-deep bg-[#fff6d6] px-4 py-3 text-sm font-semibold">
        Google chwilowo ogranicza odczyty arkusza. Odczekaj minutę i spróbuj jeszcze raz (jednego kliknięcia).
      </p>
    );
  if (code === "error" || code === "forbidden")
    return (
      <p role="alert" className="rounded-2xl border-2 border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-900">
        {code === "forbidden" ? "Brak uprawnień do tej akcji." : "Nie udało się przygotować zakładek. Szczegóły są w logach Vercela."}
      </p>
    );
  const items = code.split(",").map((p) => p.split(":"));
  return (
    <div role="status" className="rounded-2xl border-2 border-success bg-success-soft px-4 py-3 text-sm font-semibold">
      <p className="font-extrabold">Gotowe. Stan zakładek:</p>
      <ul className="mt-1">
        {items.map(([k, v]) => (
          <li key={k}>
            {TAB_NAME[k] ?? k}: {RESULT_NAME[v] ?? v}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Draft({ on }: { on: boolean }) {
  return on ? <span className="rounded-full bg-brand-soft px-2 py-0.5 text-xs font-extrabold text-brand">szkic</span> : null;
}
