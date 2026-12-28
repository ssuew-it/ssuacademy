import { ForbiddenError, authorize, loadActor } from "../auth/authorize.ts";
import { driveFileId, type MaterialOwner } from "../domain/materials.ts";
import type { Repository } from "../repo/repository.ts";
import { currentConfig } from "./participant.ts";
import { assignedScenario, loadScenarios } from "./scenarios.ts";

// Zdjęcia do zadań. Adres prosi o materiał zadania lub wariantu, nigdy o dowolny plik,
// więc nie da się przez niego obejrzeć innych plików, do których konto aplikacji ma dostęp.

/** Id pliku na Dysku albo null, gdy nie ma takiej pozycji lub zdjęcia. Bez uprawnień rzuca ForbiddenError. */
export async function findMaterialFile(
  repo: Repository,
  email: string | null | undefined,
  owner: MaterialOwner,
  id: string,
): Promise<string | null> {
  const label = `material:${owner}:${id}`;
  if (!email) throw new ForbiddenError("unauthenticated");
  const actor = await loadActor(repo, email);
  const scenarios = owner === "scenario" ? await loadScenarios(repo) : [];
  const scenario = scenarios.find((s) => s.id === id);
  const questId = owner === "scenario" ? scenario?.questId : id;
  const quest = questId ? (await repo.readAll("quests")).find((q) => q.id === questId) : undefined;
  if (!quest) {
    await authorize(repo, email, { role: "superadmin" }, label);
    return null;
  }

  const committee = quest.committee.trim().toUpperCase();
  const reviews = actor.isSuperadmin || actor.reviewerOf.some((c) => c === committee);
  if (!reviews) {
    await authorize(repo, email, { role: "participant" }, label);
    if (!actor.committees.includes(committee)) throw new ForbiddenError("not_in_committee");
    if (scenario) {
      const [config, events] = await Promise.all([repo.readAll("config"), repo.readAll("events")]);
      const mine = assignedScenario(scenarios, events, { email: actor.email, questId: quest.id, semester: currentConfig(config).semester });
      if (mine?.id !== scenario.id) throw new ForbiddenError("scenario_not_assigned");
    }
  }
  return driveFileId((scenario ?? quest).material);
}
