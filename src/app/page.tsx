import { Suspense } from "react";
import Link from "next/link";
import { signIn, signOut } from "@/auth";
import { BadgePopup } from "@/components/badge-popup";
import { Mascot, type Pose } from "@/components/mascot";
import { ParticipantDashboard } from "@/components/participant-dashboard";
import { authorize, loadActor } from "@/lib/auth/authorize";
import { getRepository } from "@/lib/repo";
import { getSessionEmail } from "@/lib/session";
import { getBadges } from "@/lib/services/badges";
import { getDashboard } from "@/lib/services/participant";

// Strona zależy od sesji, więc cała treść dynamiczna siedzi w <Suspense>
// (wymóg cacheComponents w tej wersji Next.js).
export default function Home() {
  return (
    <Suspense
      fallback={
        <Shell pose="mysli" animated>
          <p className="text-muted">Nastukan się rozgląda…</p>
        </Shell>
      }
    >
      <HomeContent />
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

async function HomeContent() {
  const email = await getSessionEmail();

  if (!email) {
    return (
      <Shell animated>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">SSU Academy</h1>
          <p className="mt-1 text-sm font-medium uppercase tracking-widest text-muted">
            Matryca Kompetencji
          </p>
        </div>
        <p className="text-muted">
          Cześć, jestem Nastukan. Poprowadzę Cię przez kilka krótkich zadań. To{" "}
          <strong className="text-foreground">nie jest egzamin</strong> i nie wpływa na Twoje
          członkostwo.
        </p>
        <form
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/" });
          }}
        >
          <button className={buttonClass}>Zaloguj się kontem Samorządu</button>
        </form>
      </Shell>
    );
  }

  const repo = getRepository();
  const actor = await loadActor(repo, email);

  if (actor.isParticipant) {
    const data = await getDashboard(repo, email);
    const canReview = actor.isSuperadmin || actor.reviewerOf.length > 0;
    // Pop-in odznak tylko po zgodzie (przed nią ekran startowy ma być spokojny).
    const unseen = data.consented
      ? (await getBadges(repo, email)).badges.filter((b) => b.unseen)
      : [];
    return (
      <>
        <ParticipantDashboard data={data} canReview={canReview} />
        <BadgePopup unseen={unseen.map(({ id, name, hint, icon }) => ({ id, name, hint, icon }))} />
      </>
    );
  }

  if (actor.isSuperadmin || actor.reviewerOf.length > 0) {
    const roles = [
      actor.isSuperadmin ? "administrator" : null,
      actor.reviewerOf.length ? `reviewer (${actor.reviewerOf.join(", ")})` : null,
    ].filter(Boolean);
    return (
      <Shell pose="wspiera">
        <h1 className="text-2xl font-bold">Cześć, {actor.member?.fullName || actor.email}!</h1>
        <p className="text-muted">Twoja rola: {roles.join(" · ")}</p>
        <Link href="/review" className={buttonClass}>
          Przejdź do oceniania
        </Link>
        <p className="text-xs text-muted">Heatmapa Komisji pojawi się w Fazie 4.</p>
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
        Operacyjnych, a dodamy Cię do listy.
      </p>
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
