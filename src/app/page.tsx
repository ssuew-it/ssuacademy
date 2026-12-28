import { Suspense } from "react";
import Link from "next/link";
import { signIn, signOut } from "@/auth";
import { BadgePopup } from "@/components/badge-popup";
import { LoadingState } from "@/components/loading-state";
import { LoginHero } from "@/components/login-hero";
import { Mascot, type Pose } from "@/components/mascot";
import { ParticipantDashboard } from "@/components/participant-dashboard";
import { SheetWarning } from "@/components/sheet-warning";
import { authorize, decide, loadActor } from "@/lib/auth/authorize";
import { getRepository } from "@/lib/repo";
import { getSessionEmail } from "@/lib/session";
import { getBadges } from "@/lib/services/badges";
import { getDashboard } from "@/lib/services/participant";

// Strona zależy od sesji, więc cała treść dynamiczna siedzi w <Suspense>
// (wymóg cacheComponents w tej wersji Next.js).
type Search = Promise<{ k?: string }>;

export default function Home({ searchParams }: { searchParams: Search }) {
  return (
    <Suspense
      fallback={<LoadingState text="Nastukan się rozgląda…" withSky />}
    >
      <HomeContent searchParams={searchParams} />
    </Suspense>
  );
}

function Shell({
  children,
  pose = "wita",
  animated = false,
}: {
  children: React.ReactNode;
  pose?: Pose;
  /** Maskotka z pętlą klatkową. Tylko tam, gdzie ma być żywo (logowanie), nie na ekranach oceniania. */
  animated?: boolean;
}) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-4 py-10 text-center">
      <Mascot pose={pose} size={200} priority animated={animated} />
      {children}
    </main>
  );
}

const buttonClass = "btn";

async function HomeContent({ searchParams }: { searchParams: Search }) {
  const email = await getSessionEmail();

  if (!email) {
    return (
      <LoginHero>
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/" });
          }}
        >
          <button className={buttonClass}>Zaloguj się kontem Samorządu</button>
        </form>
      </LoginHero>
    );
  }

  const repo = getRepository();
  const actor = await loadActor(repo, email);

  const warning = actor.isSuperadmin && (
    <Suspense fallback={null}>
      <SheetWarning repo={repo} />
    </Suspense>
  );

  if (actor.isParticipant) {
    const { k } = await searchParams;
    const data = await getDashboard(repo, email, new Date(), k);
    const canReview = actor.isSuperadmin || actor.reviewerOf.length > 0;
    // Pop-in odznak tylko po zgodzie (przed nią ekran startowy ma być spokojny).
    const unseen = data.consented
      ? (await getBadges(repo, email)).badges.filter((b) => b.unseen)
      : [];
    return (
      <>
        {warning && <div className="px-4 pt-4">{warning}</div>}
        <ParticipantDashboard data={data} canReview={canReview} isSuperadmin={actor.isSuperadmin} />
        <BadgePopup key={unseen.map((b) => b.id).join()} unseen={unseen.map(({ id, name, hint, icon }) => ({ id, name, hint, icon }))} />
      </>
    );
  }

  if (actor.isSuperadmin || actor.reviewerOf.length > 0) {
    const canCheckContent = decide(actor, { role: "content" }).ok;
    const roles = [
      actor.isSuperadmin ? "administrator" : null,
      actor.reviewerOf.length ? `reviewer (${actor.reviewerOf.join(", ")})` : null,
    ].filter(Boolean);
    return (
      <Shell pose="wspiera">
        <h1 className="text-2xl font-bold">Cześć, {actor.member?.fullName || actor.email}!</h1>
        <p className="text-muted">Twoja rola: {roles.join(" · ")}</p>
        {warning}
        {canCheckContent && (
          <Link href="/content" className={buttonClass}>
            Sprawdź treści
          </Link>
        )}
        <Link href="/review" className={canCheckContent ? "btn-quiet" : buttonClass}>
          Przejdź do oceniania
        </Link>
        <Link href="/learn" className="btn-quiet">
          Moduły nauki
        </Link>
        <Link href="/heatmap" className="btn-quiet">
          Heatmapa Komisji
        </Link>
        {actor.isSuperadmin && (
          <Link href="/admin/progress" className="btn-quiet">
            Postęp pilotażu
          </Link>
        )}
        <SignOut />
      </Shell>
    );
  }

  // Zalogowany kontem z domeny, ale spoza tabeli Członkowie: odmowa + wpis do Log.
  await authorize(repo, email, { role: "participant" }, "home").catch(() => undefined);
  return (
    <Shell pose="wspiera">
      <h1 className="text-2xl font-bold">Nie widzę Cię na liście</h1>
      <p className="text-muted">
        Konto <span className="font-medium text-foreground">{actor.email}</span> nie jest
        przypisane do żadnej Komisji. Napisz do Wiceprzewodniczącego ds. Strategii i Działań
        Operacyjnych, a dodamy Cię do listy. Moduły nauki są dostępne od razu.
      </p>
      <Link href="/learn" className={buttonClass}>
        Przejdź do modułów
      </Link>
      <SignOut />
    </Shell>
  );
}

function SignOut() {
  return (
    <form
      action={async () => {
        "use server";
        await signOut({ redirectTo: "/" });
      }}
    >
      <button className="text-sm text-muted underline underline-offset-4">Wyloguj</button>
    </form>
  );
}
