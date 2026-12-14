import { Suspense } from "react";
import { auth, signIn, signOut } from "@/auth";
import { Mascot, type Pose } from "@/components/mascot";
import { authorize, loadActor } from "@/lib/auth/authorize";
import { getRepository } from "@/lib/repo";

// Strona jest zależna od sesji, więc cała treść dynamiczna siedzi w <Suspense>
// (wymóg cacheComponents w tej wersji Next.js).
export default function Home() {
  return (
    <Suspense
      fallback={
        <Shell pose="mysli">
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
}: {
  children: React.ReactNode;
  pose?: Pose;
}) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-4 py-10 text-center">
      <Mascot pose={pose} size={176} priority />
      {children}
    </main>
  );
}

const buttonClass =
  "inline-flex min-h-12 items-center justify-center rounded-full bg-accent px-6 text-base font-semibold text-accent-ink transition active:scale-95";

async function HomeContent() {
  const session = await auth();

  if (!session?.user?.email) {
    return (
      <Shell>
        <h1 className="text-3xl font-bold tracking-tight">SSU Academy</h1>
        <p className="-mt-3 text-sm font-medium uppercase tracking-widest text-muted">
          Matryca Kompetencji
        </p>
        <p className="text-muted">
          Cześć, jestem Nastukan. Poprowadzę Cię przez kilka krótkich zadań.
          To <strong>nie jest egzamin</strong> i nie wpływa na Twoje członkostwo.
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
  const actor = await loadActor(repo, session.user.email);
  const roles: string[] = [];
  if (actor.isSuperadmin) roles.push("superadmin");
  if (actor.reviewerOf.length) roles.push(`reviewer (${actor.reviewerOf.join(", ")})`);
  if (actor.isParticipant) roles.push("uczestnik");

  if (roles.length === 0) {
    // Zalogowany kontem z domeny, ale spoza tabeli Członkowie: odmowa + wpis do Log.
    await authorize(repo, session.user.email, { role: "participant" }, "home").catch(
      () => undefined, // odmowa jest już zapisana w Log przez authorize()
    );
    return (
      <Shell pose="wspiera">
        <h1 className="text-2xl font-bold">Nie widzę Cię na liście</h1>
        <p className="text-muted">
          Konto <span className="font-medium">{actor.email}</span> nie jest
          przypisane do żadnej Komisji. Napisz do Wiceprzewodniczącego ds.
          Strategii i Działań Operacyjnych, a dodamy Cię do listy.
        </p>
        <SignOut />
      </Shell>
    );
  }

  return (
    <Shell>
      <h1 className="text-2xl font-bold">Cześć, {actor.member?.fullName || actor.email}!</h1>
      <p className="text-muted">Twoja rola: {roles.join(" · ")}</p>
      <p className="rounded-2xl border border-line bg-surface p-4 text-sm text-muted">
        Szkielet Fazy 1. Tu pojawią się questy, karta rozwoju i panel oceniania.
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
