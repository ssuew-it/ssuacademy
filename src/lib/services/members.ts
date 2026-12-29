import { z } from "zod";
import { COMMITTEES, authorize, committeesOf, loadActor, normalizeEmail, writeLog, type Actor, type Committee } from "../auth/authorize.ts";
import { committeeName } from "../content/committees.ts";
import { TRACKS, isTrial } from "../domain/tracks.ts";
import type { Repository } from "../repo/repository.ts";
import type { Row } from "../repo/schema.ts";
import { UserError } from "./participant.ts";

// Lista osób w Komisji prowadzona z aplikacji. Członek Zarządu dopisuje i usuwa uczestników
// swojej Komisji, superadmin każdej. Roli REVIEWER i superadmina nie da się nadać ani zabrać
// z aplikacji: to zostaje w arkuszu, żeby pomyłka albo przejęte konto nie dały komuś pełnego wglądu.

const HELPER = "ZASTEPCA_REVIEWERA";
const isTrue = (v: string) => ["true", "tak", "1", "yes"].includes(v.trim().toLowerCase());
const rolesOf = (m: Row<"members">) => m.roles.toUpperCase().split(/[,;\s]+/).filter(Boolean);
const domain = () => (process.env.ALLOWED_DOMAIN ?? "samorzad.ue.wroc.pl").trim().toLowerCase();

export interface RosterPerson {
  email: string;
  fullName: string;
  track: string;
  isLead: boolean;
  canReview: boolean;
  /** Ta Komisja jest główną Komisją osoby. Tylko w głównej można oceniać. */
  isMain: boolean;
  otherCommittees: string[];
}

export interface Roster {
  committee: Committee;
  isSuperadmin: boolean;
  people: RosterPerson[];
}

export async function getRoster(repo: Repository, email: string | null | undefined, committeeParam?: string): Promise<Roster> {
  const actor: Actor | null = email ? await loadActor(repo, email) : null;
  const requested = COMMITTEES.find((c) => c === committeeParam?.toUpperCase());
  const committee = (actor?.isSuperadmin ? (requested ?? actor.reviewerOf[0]) : actor?.reviewerOf[0]) ?? "PROMOCJA";
  const { isSuperadmin } = await authorize(repo, email, { role: "roster", committee }, `roster:${committee}`);

  const people = (await repo.readAll("members"))
    .filter((m) => isTrue(m.active) && committeesOf(m.committee).includes(committee))
    .map((m): RosterPerson => {
      const committees = committeesOf(m.committee);
      const isMain = committees[0] === committee;
      return {
        email: normalizeEmail(m.email),
        fullName: m.fullName || m.email,
        track: m.track,
        isLead: rolesOf(m).includes("REVIEWER"),
        canReview: isMain && rolesOf(m).includes(HELPER),
        isMain,
        otherCommittees: committees.filter((c) => c !== committee).map(committeeName),
      };
    })
    .sort((a, b) => Number(b.isLead) - Number(a.isLead) || a.fullName.localeCompare(b.fullName, "pl"));
  return { committee, isSuperadmin, people };
}

const committeeSchema = z.enum(COMMITTEES);
const addSchema = z.object({
  email: z.string().trim().toLowerCase().max(200),
  fullName: z.string().trim().min(3).max(120),
  track: z.enum(TRACKS),
  canReview: z.boolean(),
  committee: committeeSchema,
});
export type AddMemberInput = z.input<typeof addSchema>;

const TRIAL_NO_REVIEW = "Świeżątko nie pomaga w ocenianiu, bo samo robi prostsze zadania.";
const LEAD_IN_SHEET = "Role Członków Zarządu zmienia się tylko w arkuszu, w zakładce Członkowie.";

/** Uprawnienie sprawdzamy względem Komisji z żądania, zanim cokolwiek zdradzimy o danych. */
async function guard(repo: Repository, email: string | null | undefined, committee: unknown, label: string) {
  const parsed = committeeSchema.safeParse(committee);
  if (!parsed.success) throw new UserError("Nie znaleziono takiej Komisji.");
  return authorize(repo, email, { role: "roster", committee: parsed.data }, `${label}:${parsed.data}`);
}

export async function addMember(repo: Repository, email: string | null | undefined, input: AddMemberInput): Promise<void> {
  const actor = await guard(repo, email, input?.committee, "roster:add");
  const parsed = addSchema.safeParse(input);
  if (!parsed.success) throw new UserError("Podaj adres, imię i nazwisko oraz ścieżkę.");
  const { email: address, fullName, track, canReview, committee } = parsed.data;
  if (canReview && isTrial(track)) throw new UserError(TRIAL_NO_REVIEW);
  if (!/^[^@\s,;]+@[^@\s,;]+$/.test(address) || !address.endsWith(`@${domain()}`)) {
    throw new UserError(`Adres musi kończyć się na @${domain()}, bo tylko takim kontem można się zalogować.`);
  }

  const [members, config] = await Promise.all([repo.readAll("members"), repo.readAll("config")]);
  const same = members.filter((m) => normalizeEmail(m.email) === address);
  const active = same.find((m) => isTrue(m.active));
  const roles = canReview ? `UCZESTNIK,${HELPER}` : "UCZESTNIK";

  if (active) {
    const committees = committeesOf(active.committee);
    if (committees.includes(committee)) throw new UserError("Ta osoba już jest w tej Komisji.");
    if (rolesOf(active).includes("REVIEWER") || !rolesOf(active).includes("UCZESTNIK")) throw new UserError(LEAD_IN_SHEET);
    await repo.update("members", (m) => normalizeEmail(m.email) === address && isTrue(m.active), {
      committee: [...committees, committee].join(", "),
    });
  } else if (same.length) {
    // Powrót po przerwie: dane z formularza zastępują dawne, żeby nie wróciły stare uprawnienia.
    let first = true;
    await repo.update("members", (m) => normalizeEmail(m.email) === address && first && !(first = false), {
      fullName, track, committee, roles, active: "TRUE",
    });
  } else {
    await repo.append("members", {
      email: address, fullName, track, committee, roles, joinedSemester: config[0]?.semester ?? "", active: "TRUE",
    });
  }
  await writeLog(repo, actor.email, "MEMBER:ADD", `${committee}:${address}`);
}

export type MemberRef = { email: string; committee: string };

async function locate(repo: Repository, ref: MemberRef): Promise<{ address: string; member: Row<"members">; committees: string[] }> {
  const address = normalizeEmail(String(ref.email));
  const member = (await repo.readAll("members")).find((m) => normalizeEmail(m.email) === address && isTrue(m.active));
  const committees = member ? committeesOf(member.committee) : [];
  if (!member || !committees.includes(ref.committee)) throw new UserError("Tej osoby nie ma już w tej Komisji.");
  if (rolesOf(member).includes("REVIEWER")) throw new UserError(LEAD_IN_SHEET);
  return { address, member, committees };
}

/** Usuwa z Komisji. Wiersz zostaje w arkuszu, bo zgłoszenia i oceny muszą mieć właściciela. */
export async function removeMember(repo: Repository, email: string | null | undefined, ref: MemberRef): Promise<void> {
  const actor = await guard(repo, email, ref?.committee, "roster:remove");
  const { address, member, committees } = await locate(repo, ref);
  const rest = committees.filter((c) => c !== ref.committee);
  // Po odejściu z głównej Komisji główną staje się następna: pomoc w ocenianiu nie może przejść na nią sama.
  const patch: Partial<Row<"members">> = rest.length
    ? {
        committee: rest.join(", "),
        roles: committees[0] === ref.committee ? rolesOf(member).filter((r) => r !== HELPER).join(",") : member.roles,
      }
    : { active: "FALSE" };
  await repo.update("members", (m) => normalizeEmail(m.email) === address && isTrue(m.active), patch);
  await writeLog(repo, actor.email, "MEMBER:REMOVE", `${ref.committee}:${address}`);
}

/** Włącza lub wyłącza pomoc w ocenianiu (ZASTEPCA_REVIEWERA). */
export async function setReviewHelper(
  repo: Repository,
  email: string | null | undefined,
  ref: MemberRef & { on: boolean },
): Promise<void> {
  const actor = await guard(repo, email, ref?.committee, "roster:helper");
  const { address, member, committees } = await locate(repo, ref);
  if (committees[0] !== ref.committee) throw new UserError("Ocenianie ustawia się w głównej Komisji tej osoby.");
  if (ref.on === true && isTrial(member.track)) throw new UserError(TRIAL_NO_REVIEW);
  const roles = [...rolesOf(member).filter((r) => r !== HELPER), ...(ref.on === true ? [HELPER] : [])].join(",");
  await repo.update("members", (m) => normalizeEmail(m.email) === address && isTrue(m.active), { roles });
  await writeLog(repo, actor.email, ref.on === true ? "MEMBER:HELPER_ON" : "MEMBER:HELPER_OFF", `${ref.committee}:${address}`);
}
