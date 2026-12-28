import type { Repository } from "../repo/repository.ts";
import type { Row } from "../repo/schema.ts";

export const COMMITTEES = [
  "PROMOCJA",
  "KZ",
  "DIJK",
  "HR",
  "FINANSE",
  "ADMINISTRACJA",
] as const;
export type Committee = (typeof COMMITTEES)[number];

/** Komisje z kolumny `komisja` (lista po przecinku lub średniku). Pierwsza jest główna. */
export function committeesOf(raw: string): string[] {
  return [...new Set(raw.split(/[,;]+/).map((c) => c.trim().toUpperCase()).filter(Boolean))];
}

export type Requirement =
  | { role: "learner" } // każde konto z domeny Samorządu (domenę pilnuje logowanie)
  | { role: "participant" }
  | { role: "reviewer"; committee: Committee }
  /** Sprawdzanie treści przed startem. Bez `committee`: moduły nauki i strona zbiorcza. */
  | { role: "content"; committee?: Committee }
  /** Lista osób w Komisji: Członek Zarządu w swojej, superadmin w każdej. */
  | { role: "roster"; committee: Committee }
  | { role: "superadmin" };

export interface Actor {
  email: string;
  member: Row<"members"> | null; // null = nie ma w tabeli Członkowie lub nieaktywny
  isParticipant: boolean;
  /** Komisje, w których osoba robi matrycę. Pierwsza jest główna. */
  committees: string[];
  /** Tylko główna Komisja: dopisanie kolejnej nie daje wglądu w cudze prace. */
  reviewerOf: Committee[];
  /** Rola REVIEWER (Członek Zarządu), a nie samo oddelegowanie do oceniania. */
  isLead: boolean;
  isSuperadmin: boolean;
}

export type Decision = { ok: true } | { ok: false; reason: string };

export class ForbiddenError extends Error {
  constructor(reason: string) {
    super(reason);
    this.name = "ForbiddenError";
  }
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function isTrue(v: string): boolean {
  return ["true", "tak", "1", "yes"].includes(v.trim().toLowerCase());
}

function splitList(v: string): string[] {
  return v
    .split(/[,;\s]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function asCommittee(v: string): Committee | null {
  const c = v.trim().toUpperCase();
  return (COMMITTEES as readonly string[]).includes(c) ? (c as Committee) : null;
}

// Role w kolumnie `rola` (lista po przecinku): UCZESTNIK, REVIEWER, ZASTEPCA_REVIEWERA.
// Członek Zarządu ma REVIEWER, a na testach wewnętrznych także UCZESTNIK: rozwiązuje questy,
// ale zachowuje wgląd w treści i nazwiska. Zastępca to uczestnik oddelegowany do oceniania.
export function resolveActor(
  email: string,
  members: Row<"members">[],
  config: Row<"config">[],
): Actor {
  const normalized = normalizeEmail(email);
  const member =
    members.find((m) => normalizeEmail(m.email) === normalized && isTrue(m.active)) ??
    null;

  const superadmins = config.flatMap((c) => splitList(c.superadmins)).map(normalizeEmail);
  const isSuperadmin = superadmins.includes(normalized);

  const roles = member ? splitList(member.roles).map((r) => r.toUpperCase()) : [];
  const committees = member ? committeesOf(member.committee) : [];
  const committee = asCommittee(committees[0] ?? "");

  const reviewerOf: Committee[] =
    committee && (roles.includes("REVIEWER") || roles.includes("ZASTEPCA_REVIEWERA"))
      ? [committee]
      : [];

  return {
    email: normalized,
    member,
    isParticipant: roles.includes("UCZESTNIK"),
    committees,
    reviewerOf,
    isLead: reviewerOf.length > 0 && roles.includes("REVIEWER"),
    isSuperadmin,
  };
}

// Czysta funkcja decyzyjna, bez I/O, łatwa do przetestowania.
// Superadmin spełnia wymagania reviewera i superadmina, ale wymaganie
// `participant` dotyczy własnych danych, więc wymaga członkostwa.
export function decide(actor: Actor, req: Requirement): Decision {
  switch (req.role) {
    case "learner":
      return { ok: true };
    case "superadmin":
      return actor.isSuperadmin ? { ok: true } : { ok: false, reason: "not_superadmin" };
    case "reviewer":
      if (actor.isSuperadmin) return { ok: true };
      return actor.reviewerOf.includes(req.committee)
        ? { ok: true }
        : { ok: false, reason: "not_reviewer_of_committee" };
    case "content":
      if (actor.isSuperadmin) return { ok: true };
      // Uczestnik (także zastępca reviewera) zobaczyłby warianty i klucz do własnych questów.
      if (actor.isParticipant && !actor.isLead) return { ok: false, reason: "participant_cannot_see_content" };
      return (req.committee ? actor.reviewerOf.includes(req.committee) : actor.reviewerOf.length > 0)
        ? { ok: true }
        : { ok: false, reason: "not_content_reviewer" };
    case "roster":
      return actor.isSuperadmin || (actor.isLead && actor.reviewerOf.includes(req.committee))
        ? { ok: true }
        : { ok: false, reason: "not_lead_of_committee" };
    case "participant":
      return actor.isParticipant ? { ok: true } : { ok: false, reason: "not_participant" };
  }
}

export async function loadActor(repo: Repository, email: string): Promise<Actor> {
  const [members, config] = await Promise.all([
    repo.readAll("members"),
    repo.readAll("config"),
  ]);
  return resolveActor(email, members, config);
}

export async function writeLog(
  repo: Repository,
  email: string,
  action: string,
  object: string,
): Promise<void> {
  try {
    await repo.append("log", {
      timestamp: new Date().toISOString(),
      email,
      action,
      object,
    });
  } catch (err) {
    // Log nie może zablokować obsługi, ale błąd musi być widoczny w logach Vercel.
    console.error("[log] zapis do zakładki Log nie powiódł się", err);
  }
}

/**
 * Jedyna bramka dostępu. Każda funkcja serwerowa wołana z klienta przechodzi
 * przez `authorize()`. Odmowa trafia do zakładki Log i rzuca ForbiddenError.
 */
export async function authorize(
  repo: Repository,
  email: string | null | undefined,
  req: Requirement,
  objectLabel = "",
): Promise<Actor> {
  if (!email) throw new ForbiddenError("unauthenticated");
  const actor = await loadActor(repo, email);
  const decision = decide(actor, req);
  if (!decision.ok) {
    await writeLog(
      repo,
      actor.email,
      `DENIED:${req.role}:${decision.reason}`,
      objectLabel || ("committee" in req && req.committee) || "",
    );
    throw new ForbiddenError(decision.reason);
  }
  return actor;
}
