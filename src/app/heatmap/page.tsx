import { Suspense } from "react";
import { LoadingState } from "@/components/loading-state";
import Link from "next/link";
import { redirect } from "next/navigation";
import { COMMITTEES, ForbiddenError } from "@/lib/auth/authorize";
import { getRepository } from "@/lib/repo";
import { getSessionEmail } from "@/lib/session";
import { getHeatmap, type Heatmap } from "@/lib/services/development";

export default function HeatmapPage({ searchParams }: { searchParams: Promise<{ k?: string }> }) {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 pb-10 pt-6">
      <Suspense fallback={<LoadingState text="Nastukan rysuje mapę…" animated={false} />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

// Skala 1..3 (zmierzone) i 0..2 (deklaracje) sprowadzona do 0..1 dla koloru.
// Wartość zawsze jest też zapisana liczbą, więc kolor nie jest jedynym nośnikiem informacji.
function tone(v: number | null, min: number, max: number): string {
  // Jedna skala jasność-granat (bez czerwień-zieleń: nie oceniamy ludzi, mapujemy potrzeby
  // i nie polegamy na samym kolorze).
  if (v === null) return "bg-line text-muted";
  const r = (v - min) / (max - min);
  if (r < 0.34) return "bg-brand-soft text-brand";
  if (r < 0.67) return "bg-[#9db8d6] text-[#0f2236]";
  return "bg-brand text-white";
}

async function Content({ searchParams }: { searchParams: Promise<{ k?: string }> }) {
  const { k } = await searchParams;
  const email = await getSessionEmail();
  if (!email) redirect("/");

  let map: Heatmap;
  try {
    map = await getHeatmap(getRepository(), email, k);
  } catch (err) {
    if (err instanceof ForbiddenError) redirect("/");
    throw err;
  }

  const clusters = new Map<string, Heatmap["cells"]>();
  for (const c of map.cells) clusters.set(c.cluster, [...(clusters.get(c.cluster) ?? []), c]);

  return (
    <>
      <header>
        <Link href="/review" className="text-sm text-muted underline underline-offset-4">
          Ocenianie
        </Link>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Heatmapa: {map.committee}</h1>
        <p className="text-sm text-muted">
          {map.participants} uczestników. Widok zbiorczy, bez nazwisk, tylko tej Komisji. Wartości ukrywamy,
          gdy dane ma mniej niż {map.minGroupSize} osoby. Mapa ma podpowiedzieć, jakie szkolenia się przydadzą.
        </p>
      </header>

      {map.isSuperadmin && (
        <nav aria-label="Komisja" className="flex flex-wrap gap-2">
          {COMMITTEES.map((c) => (
            <Link
              key={c}
              href={`/heatmap?k=${c}`}
              className={`rounded-full border-2 px-3 py-1.5 text-xs font-bold ${
                c === map.committee ? "border-brand bg-brand text-white" : "border-line bg-surface"
              }`}
            >
              {c}
            </Link>
          ))}
        </nav>
      )}

      <ul aria-label="Legenda skali" className="flex flex-wrap items-center gap-2 text-xs font-bold text-muted">
        <li className="rounded-lg bg-brand-soft px-2 py-1 text-brand">niski</li>
        <li className="rounded-lg bg-[#9db8d6] px-2 py-1 text-[#0f2236]">średni</li>
        <li className="rounded-lg bg-brand px-2 py-1 text-white">wysoki</li>
        <li className="rounded-lg bg-accent px-2 py-1 text-accent-ink">udział ślepych plamek</li>
      </ul>

      {map.cells.length === 0 && (
        <p className="card p-4 text-sm text-muted">
          Ta Komisja nie ma jeszcze listy kompetencji.
        </p>
      )}

      {[...clusters.entries()].map(([cluster, cells]) => (
        <section key={cluster} className="card overflow-x-auto p-4">
          <h2 className="mb-2 text-lg font-extrabold">{cluster}</h2>
          <table className="w-full min-w-[30rem] text-sm">
            <thead className="text-left text-xs font-bold text-muted">
              <tr>
                <th className="sticky left-0 bg-surface pb-1 pr-2 font-bold">Kompetencja</th>
                <th className="pb-1 text-center font-medium">Zmierzone (1–3)</th>
                <th className="pb-1 text-center font-medium">Zadeklarowane (0–2)</th>
                <th className="pb-1 text-center font-medium">Chcą rozwijać</th>
                <th className="pb-1 text-center font-medium">Ślepa plamka</th>
              </tr>
            </thead>
            <tbody>
              {cells.map((c) => (
                <tr key={c.competencyId} className="border-t border-line">
                  <td className="sticky left-0 bg-surface py-1.5 pr-2 font-semibold">{c.name}</td>
                  <Cell cls={tone(c.measured.level, 1, 3)} value={c.measured.level?.toFixed(2)} n={c.measured.n} />
                  <Cell cls={tone(c.declared.level, 0, 2)} value={c.declared.level?.toFixed(2)} n={c.declared.n} />
                  <Cell
                    cls="bg-line/60"
                    value={c.declared.wantToGrow === null ? undefined : `${Math.round(c.declared.wantToGrow * 100)}%`}
                    n={c.declared.n}
                  />
                  <Cell
                    cls="bg-accent text-accent-ink"
                    value={c.blindSpotShare === null ? undefined : `${Math.round(c.blindSpotShare * 100)}%`}
                    n={c.measured.n}
                  />
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}

      <p className="text-xs text-muted">
        Zmierzone to średnia z ocen questów. Zadeklarowane to, co ludzie sami o sobie zaznaczyli i czego
        nikt nie sprawdzał, więc nie łącz tych dwóch rzeczy we wnioskach.
      </p>
    </>
  );
}

function Cell({ cls, value, n }: { cls: string; value?: string; n: number }) {
  return (
    <td className="px-1 py-1 text-center">
      <span className={`inline-block min-w-16 rounded-lg px-2 py-1 font-semibold tabular-nums ${value ? cls : "bg-line text-muted"}`}>
        {value ?? (n === 0 ? "brak" : "za mało")}
      </span>
    </td>
  );
}
