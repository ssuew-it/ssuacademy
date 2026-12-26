import type { CommitteeTab } from "../services/participant.ts";
import { committeeName } from "./committees.ts";

function questCount(n: number): string {
  if (n === 1) return "1 quest";
  const few = n % 10 >= 2 && n % 10 <= 4 && !(n % 100 >= 12 && n % 100 <= 14);
  return `${n} ${few ? "questy" : "questów"}`;
}

/** Zdanie pod powitaniem: co czeka w Komisji albo w kilku Komisjach. */
export function welcomeText(committees: CommitteeTab[], minutes: number): string {
  if (committees.length > 1) {
    const names = committees.map((c) => committeeName(c.id));
    return `Działasz w kilku Komisjach: ${names.slice(0, -1).join(", ")} i ${names.at(-1)}. W każdej masz osobną ścieżkę questów i osobną kartę rozwoju.`;
  }
  const total = committees[0]?.total ?? 0;
  if (total === 0) return "Questy Twojej Komisji jeszcze powstają. Pokażę Ci już teraz, jak to działa.";
  return `Czeka na Ciebie ${questCount(total)}, razem ok. ${minutes} minut. Możesz zrobić wszystko za jednym razem.`;
}
