import { ForbiddenError, authorize, decide, loadActor, type Actor } from "../auth/authorize.ts";
import { driveFileId, type MaterialOwner } from "../domain/materials.ts";
import { isTrue, stepMaterialId } from "../domain/modules.ts";
import { dayKey } from "../domain/time.ts";
import { questsForTrack, scheduleFor } from "../domain/tracks.ts";
import type { Repository } from "../repo/repository.ts";
import { currentConfig } from "./participant.ts";
import { assignedScenario, loadScenarios } from "./scenarios.ts";

// Zdjęcia do zadań. Adres prosi o materiał zadania lub wariantu, nigdy o dowolny plik,
// więc nie da się przez niego obejrzeć innych plików, do których konto aplikacji ma dostęp.

/** Zdjęcie przy kroku lekcji, `id` to `lekcja:kolejność`. Szkice widzą tylko osoby sprawdzające treści. */
async function findStepFile(repo: Repository, email: string, actor: Actor, id: string, label: string): Promise<string | null> {
  const seesDrafts = decide(actor, { role: "content" }).ok;
  await authorize(repo, email, { role: seesDrafts ? "content" : "learner" }, label);
  const [steps, lessons, modules] = await Promise.all([repo.readAll("steps"), repo.readAll("lessons"), repo.readAll("modules")]);
  const step = steps.find((s) => stepMaterialId(s) === id && s.material.trim());
  const lesson = lessons.find((l) => l.id === step?.lessonId);
  const parent = modules.find((m) => m.id === lesson?.moduleId);
  if (!step || !lesson || !parent) return null;
  if (!seesDrafts && !(isTrue(lesson.active) && isTrue(parent.active))) return null;
  return driveFileId(step.material);
}

/** Id pliku na Dysku albo null, gdy nie ma takiej pozycji lub zdjęcia. Bez uprawnień rzuca ForbiddenError. */
export async function findMaterialFile(
  repo: Repository,
  email: string | null | undefined,
  owner: MaterialOwner,
  id: string,
  now = new Date(),
): Promise<string | null> {
  const label = `material:${owner}:${id}`;
  if (!email) throw new ForbiddenError("unauthenticated");
  const actor = await loadActor(repo, email);
  if (owner === "step") return findStepFile(repo, email, actor, id, label);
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
    const config = await repo.readAll("config");
    const track = actor.member?.track;
    if (!scheduleFor(config[0], track, dayKey(now)).open || questsForTrack([quest], track).length === 0) throw new ForbiddenError("quest_not_available");
    if (scenario) {
      const events = await repo.readAll("events");
      const mine = assignedScenario(scenarios, events, { email: actor.email, questId: quest.id, semester: currentConfig(config).semester });
      if (mine?.id !== scenario.id) throw new ForbiddenError("scenario_not_assigned");
    }
  }
  return driveFileId((scenario ?? quest).material);
}
