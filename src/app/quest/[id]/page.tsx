import { createHash } from "node:crypto";
import { Suspense } from "react";
import { LoadingState } from "@/components/loading-state";
import Link from "next/link";
import { redirect } from "next/navigation";
import { QuestFlow } from "@/components/quest-flow";
import { Mascot } from "@/components/mascot";
import { ForbiddenError } from "@/lib/auth/authorize";
import { withCommittee } from "@/lib/content/committees";
import { draftKey } from "@/lib/draft";
import { getRepository } from "@/lib/repo";
import { getSessionEmail } from "@/lib/session";
import { UserError, getQuest, type QuestView } from "@/lib/services/participant";

export default function QuestPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-4 pb-10 pt-6">
      <Suspense fallback={<LoadingState text="Nastukan szuka questa…" />}>
        <QuestContent params={params} />
      </Suspense>
    </main>
  );
}

async function QuestContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const email = await getSessionEmail();
  if (!email) redirect("/");

  let quest: QuestView | null = null;
  let message: string | null = null;
  try {
    quest = await getQuest(getRepository(), email, decodeURIComponent(id));
  } catch (err) {
    if (err instanceof ForbiddenError) redirect("/");
    if (err instanceof UserError) message = err.message;
    else throw err;
  }

  if (!quest) return <Blocked text={message ?? "Nie znaleziono takiego questa."} />;
  const home = withCommittee("/", quest.committee);
  if (quest.lock.state === "done") return <Blocked home={home} text="Ten quest jest już oddany. Dobra robota!" />;
  if (quest.lock.state === "locked_cooldown")
    return <Blocked home={home} text="Na dziś wystarczy. Ten quest odblokuje się jutro." />;
  if (quest.lock.state !== "open") return <Blocked home={home} text="Ten quest odblokuje się po poprzednim." />;
  // Skrót zamiast e-maila: klucz szkicu zostaje w przeglądarce, także na wspólnym komputerze.
  const owner = createHash("sha256").update(email.trim().toLowerCase()).digest("hex").slice(0, 16);
  return <QuestFlow quest={quest} storageKey={draftKey(owner, quest.id)} />;
}

function Blocked({ text, home = "/" }: { text: string; home?: string }) {
  return (
    <div className="flex flex-col items-center gap-4 pt-10 text-center">
      <Mascot pose="mysli" size={160} />
      <p>{text}</p>
      <Link href={home} className="font-semibold underline underline-offset-4">
        Wróć do listy
      </Link>
    </div>
  );
}
