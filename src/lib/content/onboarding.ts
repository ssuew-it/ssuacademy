import type { CommitteeTab } from "../services/participant.ts";
import { plural } from "../domain/plural.ts";
import { committeeName } from "./committees.ts";

function questCount(n: number): string {
  return `${n} ${plural(n, "quest", "questy", "questów")}`;
}

/** Zdanie pod powitaniem: co czeka w Komisji albo w kilku Komisjach. */
export function welcomeText(committees: CommitteeTab[], minutes: number, opening: string | null = null): string {
  if (opening) return `${opening} Mogę Ci już pokazać, jak to działa.`;
  if (committees.length > 1) {
    const names = committees.map((c) => committeeName(c.id));
    return `Działasz w kilku Komisjach: ${names.slice(0, -1).join(", ")} i ${names.at(-1)}. W każdej masz osobną ścieżkę questów i osobną kartę rozwoju.`;
  }
  const total = committees[0]?.total ?? 0;
  if (total === 0) return "Questy Twojej Komisji jeszcze powstają, ale mogę Ci już pokazać, jak to działa.";
  return `${plural(total, "Czeka", "Czekają", "Czeka")} na Ciebie ${questCount(total)}, razem ok. ${minutes} minut, więc spokojnie zrobisz wszystko za jednym posiedzeniem.`;
}
