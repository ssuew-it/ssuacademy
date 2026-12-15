import { Mascot } from "@/components/mascot";
import { Flame, Star } from "@/components/progress";
import { Wordmark } from "@/components/wordmark";

function Check({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      <path d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

function LoginSky() {
  return (
    <div aria-hidden className="login-sky">
      <span className="login-cloud" style={{ top: "9%", left: "-3rem" }} />
      <span className="login-cloud" style={{ top: "24%", right: "-4rem", transform: "scale(0.8)", animationDelay: "-9s" }} />
      <span className="login-cloud" style={{ top: "66%", left: "-5rem", transform: "scale(1.1)", animationDelay: "-5s" }} />
      <span className="login-cloud" style={{ top: "82%", right: "-3rem", transform: "scale(0.7)", animationDelay: "-14s" }} />
      <span className="login-spark" style={{ top: "14%", left: "22%" }} />
      <span className="login-spark" style={{ top: "30%", right: "14%", animationDelay: "-0.8s" }} />
      <span className="login-spark" style={{ top: "52%", left: "9%", animationDelay: "-1.5s" }} />
      <span className="login-spark" style={{ top: "70%", right: "20%", animationDelay: "-0.4s" }} />
    </div>
  );
}

/** Ekran powitalny przed logowaniem: żywa maskotka, napis, jedno główne działanie (przycisk w `children`). */
export function LoginHero({ children }: { children: React.ReactNode }) {
  return (
    <>
      <LoginSky />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-5 px-5 py-10 text-center">
        <div className="relative">
          <span aria-hidden className="absolute inset-x-8 bottom-1 h-5 rounded-full bg-white/70" />
          <Mascot pose="wita" size={250} priority animated />
        </div>

        <div className="flex flex-col items-center gap-3">
          <h1 className="m-0">
            <Wordmark className="text-[2.6rem]" />
          </h1>
          <div className="max-w-xs text-base font-semibold leading-snug text-foreground">
            <p className="m-0 text-[1.2rem] font-extrabold leading-tight">
              Cześć, jestem Nastukan!
              <br />
              Jestem Twoim przewodnikiem przez{" "}
              <span className="bg-linear-to-r from-brand to-[#c2410c] bg-clip-text font-black text-transparent">
                SSUEW&nbsp;ACADEMY
              </span>
              .
            </p>
            <p className="mt-2.5 mb-0">
              To platforma e-learningowa Samorządu Studentów UEW, która łączy zabawę z wiedzą. To{" "}
              <strong className="font-extrabold">nie jest egzamin</strong> i nie wpływa na Twoje członkostwo.
            </p>
          </div>
        </div>

        <div className="flex w-full flex-col items-stretch gap-3">{children}</div>

        <ul className="flex flex-wrap items-center justify-center gap-2 text-sm font-bold text-foreground">
          <li className="card flex items-center gap-1.5 px-3 py-1.5">
            <Star className="h-5 w-5 text-accent-deep" />
            Krótkie questy
          </li>
          <li className="card flex items-center gap-1.5 px-3 py-1.5">
            <Flame className="h-5 w-5 text-streak" />
            Serie i odznaki
          </li>
          <li className="card flex items-center gap-1.5 px-3 py-1.5">
            <Check className="h-5 w-5 text-success" />
            Bez rankingów
          </li>
        </ul>

        <p className="text-xs font-semibold text-foreground">Dostęp mają konta w domenie Samorządu.</p>
      </main>
    </>
  );
}
