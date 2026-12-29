import { Suspense } from "react";
import { redirect } from "next/navigation";
import { BackLink } from "@/components/back-link";
import { LoadingState } from "@/components/loading-state";
import { Mascot } from "@/components/mascot";
import { SurveyForm } from "@/components/survey-form";
import { ForbiddenError } from "@/lib/auth/authorize";
import { getRepository } from "@/lib/repo";
import { getSurveyState, type SurveyState } from "@/lib/services/pilot";
import { getSessionEmail } from "@/lib/session";

type Search = Promise<{ k?: string }>;

export default function SurveyPage({ searchParams }: { searchParams: Search }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pb-10 pt-6">
      <Suspense fallback={<LoadingState text="Nastukan szykuje pytania…" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function Content({ searchParams }: { searchParams: Search }) {
  const email = await getSessionEmail();
  if (!email) redirect("/");
  const { k } = await searchParams;

  let state: SurveyState;
  try {
    state = await getSurveyState(getRepository(), email, k);
  } catch (err) {
    if (err instanceof ForbiddenError) redirect("/");
    throw err;
  }

  if (state !== "open") {
    return (
      <div className="flex flex-col items-center gap-4 pt-10 text-center">
        <Mascot pose={state === "done" ? "swietuje" : "mysli"} size={160} animated />
        <p>{state === "done" ? "Ankieta jest już wypełniona. Dzięki!" : "Ankieta otworzy się po ostatnim queście."}</p>
        <BackLink href="/">Wróć do listy</BackLink>
      </div>
    );
  }

  return (
    <>
      <header>
        <BackLink href="/">Strona główna</BackLink>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Jak było?</h1>
        <p className="text-sm text-muted">
          Trzy krótkie pytania. Odpowiedzi zapisujemy bez Twojego nazwiska, a na ich podstawie poprawimy questy.
        </p>
      </header>
      <SurveyForm committee={k} />
    </>
  );
}
