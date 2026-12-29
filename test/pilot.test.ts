import { describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "../src/lib/auth/authorize.ts";
import { MemoryRepository } from "../src/lib/repo/repository.ts";
import { UserError, getDashboard } from "../src/lib/services/participant.ts";
import { getPilotProgress, getSurveyState, submitSurvey } from "../src/lib/services/pilot.ts";

const ALA = "ala@samorzad.ue.wroc.pl";
const OLA = "ola@samorzad.ue.wroc.pl";
const ADMIN = "admin@samorzad.ue.wroc.pl";
const SEM = "2026/27L";
const NOW = new Date("2027-01-20T10:00:00Z");
const ok = { rating: 4, timeFit: "W SAM RAZ", comment: "Więcej przykładów" } as const;
const sub = (email: string, questId: string, semester = SEM) => ({ id: `${email}${questId}${semester}`, email, questId, semester, submittedAt: "2027-01-10T10:00:00Z" });
const consent = (email: string) => ({ email, type: "CONSENT", points: "10", at: "2027-01-09T10:00:00Z", meta: '{"clause":"v1"}' });

function repo(submissions: ReturnType<typeof sub>[] = []) {
  return new MemoryRepository()
    .seed("config", [{ superadmins: ADMIN, semester: SEM, clauseVersion: "v1" }])
    .seed("members", [
      { email: OLA, fullName: "Ola B", committee: "PROMOCJA", roles: "UCZESTNIK", active: "TRUE" },
      { email: "Ala@samorzad.ue.wroc.pl", fullName: "Ala A", committee: "PROMOCJA", roles: "UCZESTNIK,ZASTEPCA_REVIEWERA", active: "TRUE" },
      { email: "rev@samorzad.ue.wroc.pl", fullName: "Rev", committee: "PROMOCJA", roles: "REVIEWER", active: "TRUE" },
      { email: "byla@samorzad.ue.wroc.pl", fullName: "Była", committee: "PROMOCJA", roles: "UCZESTNIK", active: "FALSE" },
    ])
    .seed("quests", [
      { id: "Q1", committee: "PROMOCJA", order: "1", active: "TRUE" },
      { id: "Q2", committee: "PROMOCJA", order: "2", active: "TRUE" },
      { id: "Q3", committee: "PROMOCJA", order: "3", active: "FALSE" },
    ])
    .seed("submissions", submissions)
    .seed("events", [consent(ALA), consent(OLA)]);
}

describe("ankieta", () => {
  it("otwiera się dopiero po wszystkich aktywnych questach", async () => {
    expect(await getSurveyState(repo([sub(ALA, "Q1")]), ALA)).toBe("locked");
    await expect(submitSurvey(repo([sub(ALA, "Q1")]), ALA, ok, NOW)).rejects.toBeInstanceOf(UserError);
    expect(await getSurveyState(repo([sub(ALA, "Q1"), sub(ALA, "Q2")]), ALA)).toBe("open");
  });
  it("zapisuje odpowiedź bez e-maila, daje 10 pkt i liczy się raz", async () => {
    const r = repo([sub(ALA, "Q1"), sub(ALA, "Q2")]);
    expect((await getDashboard(r, ALA, NOW)).surveyOpen).toBe(true);
    expect(await submitSurvey(r, ALA, ok, NOW)).toEqual({ pointsEarned: 10 });
    expect(await submitSurvey(r, ALA, ok, NOW)).toEqual({ pointsEarned: 0 });
    const rows = await r.readAll("feedback");
    expect(rows).toEqual([{ semester: SEM, committee: "PROMOCJA", day: "2027-01-20", rating: "4", timeFit: "W SAM RAZ", comment: "Więcej przykładów" }]);
    expect(JSON.stringify(rows)).not.toContain("ala@");
    expect((await getDashboard(r, ALA, NOW)).surveyOpen).toBe(false);
  });
  it("odrzuca niepełną ankietę", async () => {
    const r = repo([sub(ALA, "Q1"), sub(ALA, "Q2")]);
    await expect(submitSurvey(r, ALA, { ...ok, rating: 0 }, NOW)).rejects.toBeInstanceOf(UserError);
    expect(await r.readAll("feedback")).toHaveLength(0);
  });
});

describe("postęp pilotażu", () => {
  it("widzi go tylko superadmin", async () => {
    await expect(getPilotProgress(repo(), ALA)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(getPilotProgress(repo(), "rev@samorzad.ue.wroc.pl")).rejects.toBeInstanceOf(ForbiddenError);
  });
  it("liczy aktywnych uczestników, aktywne questy i bieżący semestr", async () => {
    const r = repo([sub(ALA, "Q1"), sub(ALA, "Q2"), sub(ALA, "Q2"), sub(OLA, "Q1"), sub(OLA, "Q3"), sub(OLA, "Q2", "stary")]);
    const p = await getPilotProgress(r, ADMIN);
    expect(p.committees).toEqual([
      {
        committee: "PROMOCJA",
        trial: false,
        totalQuests: 2,
        people: [{ name: "Ala A", submitted: 2 }, { name: "Ola B", submitted: 1 }],
        completed: 1,
        started: 1,
        target: 2,
      },
    ]);
  });
  it("pokazuje wyniki ankiety, a brak zakładki nie psuje ekranu", async () => {
    const r = repo([sub(ALA, "Q1"), sub(ALA, "Q2")]);
    await submitSurvey(r, ALA, ok, NOW);
    expect((await getPilotProgress(r, ADMIN)).survey).toMatchObject({ available: true, count: 1, average: 4, timeFit: { "W SAM RAZ": 1 } });

    const read = r.readAll.bind(r);
    vi.spyOn(r, "readAll").mockImplementation(((tab: "feedback") => (tab === "feedback" ? Promise.reject(new Error("brak zakładki")) : read(tab))) as typeof r.readAll);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await getPilotProgress(r, ADMIN)).survey).toMatchObject({ available: false, count: 0, average: null });
    log.mockRestore();
  });
});
