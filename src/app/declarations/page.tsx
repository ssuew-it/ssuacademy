import { Suspense } from "react";
import { LoadingState } from "@/components/loading-state";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DeclarationsForm } from "@/components/declarations-form";
import { Mascot } from "@/components/mascot";
import { ParticipantChrome, ParticipantShell } from "@/components/participant-shell";
import { ForbiddenError } from "@/lib/auth/authorize";
import { getRepository } from "@/lib/repo";
import { getSessionEmail } from "@/lib/session";
import { getShellStats } from "@/lib/services/participant";
import { getDeclarations, type DeclarationItem } from "@/lib/services/development";

export default function DeclarationsPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 pb-28 pt-6">
      <ParticipantChrome />
      <Suspense fallback={<LoadingState text="Nastukan szykuje listę…" />}>
        <Content />
      </Suspense>
    </main>
  );
}

async function Content() {
  const email = await getSessionEmail();
  if (!email) redirect("/");

  let items: DeclarationItem[];
  let stats: Awaited<ReturnType<typeof getShellStats>>;
  try {
    const [declarations, shellStats] = await Promise.all([
      getDeclarations(getRepository(), email),
      getShellStats(getRepository(), email),
    ]);
    items = declarations.items;
    stats = shellStats;
  } catch (err) {
    if (err instanceof ForbiddenError) redirect("/");
    throw err;
  }
  // Bez zgody nie ma kart ani deklaracji: wracamy na ekran zgody.
  if (!stats.consented) redirect("/");

  return (
    <ParticipantShell stats={stats} chrome={false}>
      <header>
        <Link href="/" className="text-sm text-muted underline underline-offset-4">
          Strona główna
        </Link>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Co już potrafisz?</h1>
        <p className="text-sm text-muted">
          Przy tych umiejętnościach nie dajemy questów. Zaznacz, jak oceniasz swoje doświadczenie. To
          deklaracja, więc pokazujemy ją osobno od wyników z questów.
        </p>
      </header>
      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-3 card p-6 text-center">
          <Mascot pose="mysli" size={120} animated />
          <p className="text-sm text-muted">Twoja Komisja nie ma jeszcze pozycji do zadeklarowania.</p>
        </div>
      ) : (
        <DeclarationsForm items={items} />
      )}
    </ParticipantShell>
  );
}
