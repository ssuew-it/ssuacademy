import type { HeaderIssue } from "@/lib/repo/headers";
import type { Repository } from "@/lib/repo/repository";

function describe(issue: HeaderIssue): string {
  switch (issue.kind) {
    case "overwritten":
      return `${issue.sheet}, komórka ${issue.cell}: ${
        issue.found ? `jest „${issue.found}”` : "jest pusto"
      }, a powinno być „${issue.header}”. Aplikacja nadal czyta tę kolumnę. Popraw nagłówek, zanim ktoś przesunie kolumny.`;
    case "missing":
      return `${issue.sheet}: brakuje kolumny „${issue.header}”. Zmiany w tej zakładce nie są widoczne w aplikacji, a część ekranów może nie działać. Przywróć ją z historii wersji arkusza.`;
    case "order":
      return `${issue.sheet}: kolumny są przestawione. Nowe wpisy trafią pod złe nagłówki, więc przywróć poprzednią kolejność.`;
  }
}

/** Ostrzeżenie o zepsutych nagłówkach. Tylko dla administratora: rolę sprawdza strona, która je wstawia. */
export async function SheetWarning({ repo }: { repo: Repository }) {
  const issues = await repo.headerIssues().catch((err) => {
    console.error("[arkusz] nie udało się sprawdzić nagłówków", err);
    return [];
  });
  if (!issues.length) return null;
  return (
    <section role="alert" className="card mx-auto flex w-full max-w-md flex-col gap-2 border-streak p-4 text-left">
      <h2 className="font-extrabold">Arkusz wymaga poprawki</h2>
      <ul className="flex flex-col gap-2 text-sm">
        {issues.map((issue, i) => (
          <li key={i} className="break-words">
            {describe(issue)}
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">Widzą to tylko administratorzy. Po poprawce zniknie w ciągu minuty.</p>
    </section>
  );
}
