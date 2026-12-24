import type { Repository } from "../repo/repository.ts";
import type { Row } from "../repo/schema.ts";

// Losowanie scenariuszy: każdy quest ma własną pulę w zakładce „Scenariusze”.
// Przydział to zdarzenie SCENARIO w dzienniku (0 pkt), więc nie zmienia się po odświeżeniu.

export const SCENARIO_EVENT = "SCENARIO";

type Scenario = Row<"scenarios">;
type EventRow = Row<"events">;

interface Assignment {
  email: string;
  questId: string;
  scenarioId: string;
}

const isTrue = (v: string) => ["true", "tak", "1"].includes(v.trim().toLowerCase());

/** Brak zakładki oznacza questy bez scenariuszy. Inne błędy (np. limit API) lecą dalej. */
export async function loadScenarios(repo: Repository): Promise<Scenario[]> {
  try {
    return await repo.readAll("scenarios");
  } catch (err) {
    if (!/unable to parse range/i.test(err instanceof Error ? err.message : String(err))) throw err;
    console.warn("[scenarios] brak zakładki Scenariusze, questy działają bez losowania");
    return [];
  }
}

function assignmentsOf(events: EventRow[], semester: string): Assignment[] {
  const out: Assignment[] = [];
  for (const e of events) {
    if (e.type !== SCENARIO_EVENT) continue;
    try {
      const m = JSON.parse(e.meta);
      if (m.semester === semester) out.push({ email: e.email.toLowerCase(), questId: m.questId, scenarioId: m.scenarioId });
    } catch {
      // Ręcznie uszkodzony wiersz: traktujemy jak brak przydziału.
    }
  }
  return out;
}

/** Przydzielony scenariusz. Przy dwóch równoczesnych otwarciach wygrywa pierwszy wiersz. */
export function assignedScenario(
  scenarios: Scenario[],
  events: EventRow[],
  who: { email: string; questId: string; semester: string },
): Scenario | null {
  const mine = assignmentsOf(events, who.semester).find((a) => a.email === who.email && a.questId === who.questId);
  return (mine && scenarios.find((s) => s.id === mine.scenarioId && s.questId === who.questId)) ?? null;
}

/** Najrzadziej wydany scenariusz questa, z pominięciem projektów, które ta osoba już miała. */
function draw(scenarios: Scenario[], assignments: Assignment[], email: string, questId: string): Scenario | null {
  const pool = scenarios.filter((s) => s.questId === questId && isTrue(s.active) && s.message.trim());
  const mine = new Set(assignments.filter((a) => a.email === email).map((a) => a.scenarioId));
  const usedProjects = new Set(scenarios.filter((s) => mine.has(s.id)).map((s) => s.project));
  const fresh = pool.filter((s) => !usedProjects.has(s.project));
  const candidates = fresh.length ? fresh : pool;
  if (!candidates.length) return null;

  const given = (s: Scenario) => assignments.filter((a) => a.scenarioId === s.id).length;
  const least = Math.min(...candidates.map(given));
  const rarest = candidates.filter((s) => given(s) === least);
  return rarest[Math.floor(Math.random() * rarest.length)];
}

/** Zwraca scenariusz osoby, a przy pierwszym otwarciu questa losuje go i zapisuje. */
export async function ensureScenario(
  repo: Repository,
  who: { email: string; questId: string; semester: string },
  now: Date,
): Promise<Scenario | null> {
  const [scenarios, events] = await Promise.all([loadScenarios(repo), repo.readAll("events")]);
  const existing = assignedScenario(scenarios, events, who);
  if (existing) return existing;

  const picked = draw(scenarios, assignmentsOf(events, who.semester), who.email, who.questId);
  if (!picked) return null;
  await repo.append("events", {
    id: crypto.randomUUID(),
    email: who.email,
    type: SCENARIO_EVENT,
    points: "0",
    at: now.toISOString(),
    meta: JSON.stringify({ questId: who.questId, scenarioId: picked.id, semester: who.semester }),
  });
  return assignedScenario(scenarios, await repo.readAll("events"), who) ?? picked;
}
