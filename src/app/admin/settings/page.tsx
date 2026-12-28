import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LoadingState } from "@/components/loading-state";
import { DeadlineForm, TestMailButton } from "@/components/settings-forms";
import { ForbiddenError } from "@/lib/auth/authorize";
import { dayKey, deadlineLine } from "@/lib/domain/time";
import { getRepository } from "@/lib/repo";
import { createRelayMailer } from "@/lib/services/reminders";
import { getSettings, type Settings } from "@/lib/services/settings";
import { getSessionEmail } from "@/lib/session";

export default function SettingsPage() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 px-4 pb-10 pt-6">
      <Suspense fallback={<LoadingState text="Nastukan otwiera ustawienia…" animated={false} />}>
        <Content />
      </Suspense>
    </main>
  );
}

const when = new Intl.DateTimeFormat("pl-PL", { timeZone: "Europe/Warsaw", dateStyle: "long", timeStyle: "short" });

async function Content() {
  const email = await getSessionEmail();
  if (!email) redirect("/");

  let data: Settings;
  try {
    data = await getSettings(getRepository(), email, createRelayMailer() !== null);
  } catch (err) {
    if (err instanceof ForbiddenError) redirect("/");
    throw err;
  }
  const today = dayKey(new Date());

  return (
    <>
      <header className="flex flex-col gap-1">
        <Link href="/" className="text-sm text-muted underline underline-offset-4">
          Strona główna
        </Link>
        <h1 className="text-3xl font-extrabold tracking-tight">Ustawienia</h1>
        <p className="text-sm text-muted">Semestr {data.semester}. Zmiany działają w ciągu kilkunastu sekund.</p>
      </header>

      <section aria-labelledby="termin" className="card flex flex-col gap-3 p-4">
        <h2 id="termin" className="text-xl font-extrabold">
          Termin questów
        </h2>
        <p className="text-sm">
          <b>{deadlineLine(data.deadline, today) ?? "Termin nie jest ustawiony, więc przypomnienia do uczestników nie wychodzą."}</b>
        </p>
        <p className="text-sm text-muted">
          Uczestnicy widzą termin na stronie głównej. Kto nie skończy, dostanie mail 7 dni, 3 dni i 1 dzień przed nim. Po
          terminie questy dalej można oddawać.
        </p>
        <DeadlineForm key={data.deadline} current={data.deadline} min={today} />
      </section>

      <section aria-labelledby="poczta" className="card flex flex-col gap-3 p-4">
        <h2 id="poczta" className="text-xl font-extrabold">
          Skrzynka do przypomnień
        </h2>
        <p className="text-sm">
          <b>{data.mailReady ? "Podłączona." : "Niepodłączona. Przypomnienia nie wychodzą."}</b>{" "}
          {data.lastReminderAt
            ? `Ostatnie przypomnienie: ${when.format(new Date(data.lastReminderAt))}.`
            : "Nie wyszło jeszcze żadne przypomnienie."}
        </p>
        {data.mailReady ? (
          <TestMailButton />
        ) : (
          <p className="text-sm text-muted">Instrukcja podłączenia jest w docs/RUNBOOK.md, w części o przypomnieniach mailowych.</p>
        )}
      </section>
    </>
  );
}
