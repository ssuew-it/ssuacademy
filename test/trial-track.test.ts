import { describe, expect, it } from "vitest";
import { ForbiddenError } from "../src/lib/auth/authorize.ts";
import { isTrial, openingLine, questsForTrack, scheduleFor } from "../src/lib/domain/tracks.ts";
import { welcomeText } from "../src/lib/content/onboarding.ts";
import { inspectHeader } from "../src/lib/repo/headers.ts";
import { MemoryRepository } from "../src/lib/repo/repository.ts";
import { headersOf } from "../src/lib/repo/schema.ts";
import { getContentReview } from "../src/lib/services/content-review.ts";
import { getDevelopmentCard, getHeatmap } from "../src/lib/services/development.ts";
import { findMaterialFile } from "../src/lib/services/materials.ts";
import { addMember, setReviewHelper } from "../src/lib/services/members.ts";
import { UserError, acceptConsent, getDashboard, getQuest, submitQuest } from "../src/lib/services/participant.ts";
import { getPilotProgress } from "../src/lib/services/pilot.ts";
import { planReminders } from "../src/lib/services/reminders.ts";
import { getReviewQueue, getSubmissionForReview } from "../src/lib/services/review.ts";
import { getSettings, saveTrialDates } from "../src/lib/services/settings.ts";

const D = "@samorzad.ue.wroc.pl";
const [ADMIN, LEAD, HELPER, FRESH, TRIAL] = ["admin", "zarzad", "pomoc", "swiezak", "swiezatko"].map((n) => n + D);
const SEM = "2026/27L";
const FILE = "https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz012345/view";
const at = (d: string) => new Date(`${d}T10:00:00Z`);

const quest = (id: string, order: string, track: string) => ({
  id, committee: "HR", order, title: `Tytuł ${id}`, prompt: "x", answerType: "TEKST", minutes: "10", gradingMode: "RUBRYKA",
  competencyIds: "HR-1", active: "TRUE", material: FILE, track,
});

function repo(config: Record<string, string> = {}) {
  return new MemoryRepository()
    .seed("config", [{
      semester: SEM, superadmins: ADMIN, clauseVersion: "v1", deadline: "2027-03-07",
      trialStart: "2027-03-30", trialDeadline: "2027-04-13", ...config,
    }])
    .seed("members", [
      { email: LEAD, fullName: "Zofia Zarząd", committee: "HR", roles: "REVIEWER,UCZESTNIK", track: "DZIAŁACZ", active: "TRUE" },
      { email: HELPER, fullName: "Hela Pomoc", committee: "HR", roles: "UCZESTNIK,ZASTEPCA_REVIEWERA", track: "DZIAŁACZ", active: "TRUE" },
      { email: FRESH, fullName: "Anna Nowak", committee: "HR", roles: "UCZESTNIK", track: "ŚWIEŻAK", active: "TRUE" },
      { email: TRIAL, fullName: "Tola Próbna", committee: "HR", roles: "UCZESTNIK", track: "ŚWIEŻĄTKO", active: "TRUE" },
    ])
    .seed("competencies", [{ id: "HR-1", committee: "HR", cluster: "x", name: "Feedback", method: "QUEST" }])
    .seed("quests", [quest("H-S1", "1", "ŚWIEŻĄTKO"), quest("H-S2", "2", "ŚWIEŻĄTKO"), quest("H-A", "1", ""), quest("H-B", "2", "")])
    .seed("rubrics", [{ questId: "H-S1", criterionId: "c", criterion: "k", level: "1", levelDescription: "o", weight: "1" }]);
}

const sub = (id: string, email: string, questId: string) => ({
  id, email, questId, semester: SEM, confidenceBefore: "3", answer: JSON.stringify({ text: "Odpowiedź testowa" }), submittedAt: "2027-04-01T10:00:00Z",
});

describe("ścieżki", () => {
  it("Świeżątko to nie Świeżak, a literówka bez ogonków niczego nie psuje", () => {
    for (const t of ["ŚWIEŻĄTKO", "świeżątko ", "Swiezatko", "ŚWIEŻĄTKA"]) expect(isTrial(t)).toBe(true);
    for (const t of ["ŚWIEŻAK", "DZIAŁACZ", "", undefined]) expect(isTrial(t)).toBe(false);
  });

  it("każda grupa dostaje swoje zadania", () => {
    const all = [{ id: "a", track: "" }, { id: "b", track: "ŚWIEŻĄTKO" }, { id: "c" }];
    expect(questsForTrack(all, "ŚWIEŻĄTKO").map((q) => q.id)).toEqual(["b"]);
    expect(questsForTrack(all, "ŚWIEŻAK").map((q) => q.id)).toEqual(["a", "c"]);
    expect(questsForTrack(all, "").map((q) => q.id)).toEqual(["a", "c"]);
  });

  it("każda grupa ma swój termin, a Świeżątka także datę startu", () => {
    const config = { deadline: "2027-03-07", trialStart: "2027-03-30", trialDeadline: "2027-04-13" };
    expect(scheduleFor(config, "ŚWIEŻAK", "2027-01-05")).toEqual({ deadline: "2027-03-07", start: "", open: true });
    expect(scheduleFor(config, "ŚWIEŻĄTKO", "2027-03-29")).toEqual({ deadline: "2027-04-13", start: "2027-03-30", open: false });
    expect(scheduleFor(config, "ŚWIEŻĄTKO", "2027-03-30").open).toBe(true);
    // Bez daty startu zadania czekają, żeby nikt nie zaczął przed czasem.
    expect(scheduleFor({ deadline: "2027-03-07" }, "ŚWIEŻĄTKO", "2027-03-30")).toEqual({ deadline: "", start: "", open: false });
    expect(scheduleFor(undefined, "ŚWIEŻAK", "2027-03-30")).toEqual({ deadline: "", start: "", open: true });
  });

  it("mówi słowami, kiedy start", () => {
    expect(openingLine({ start: "2027-03-30", deadline: "2027-04-13", open: false })).toBe("Twoje questy ruszają 30 marca. Czas na nie będzie do 13 kwietnia.");
    expect(openingLine({ start: "2027-03-30", deadline: "", open: false })).toBe("Twoje questy ruszają 30 marca.");
    expect(openingLine({ start: "", deadline: "", open: false })).toBe("Twoje questy jeszcze nie ruszyły. Datę startu podamy tutaj.");
    expect(openingLine({ start: "2027-03-30", deadline: "2027-04-13", open: true })).toBeNull();
  });

  it("nowe kolumny są opcjonalne", () => {
    const without = (tab: "quests" | "config", drop: string[]) => headersOf(tab).filter((h) => !drop.includes(h));
    expect(inspectHeader("quests", without("quests", ["ścieżka"]))).toMatchObject({ missing: [], repaired: [] });
    expect(inspectHeader("config", without("config", ["start_świeżątka", "deadline_świeżątka"]))).toMatchObject({ missing: [], repaired: [] });
  });
});

describe("ekran uczestnika", () => {
  it("Świeżak nie widzi zadań Świeżątek i ma termin ogólny", async () => {
    const d = await getDashboard(repo(), FRESH, at("2027-02-10"));
    expect(d.quests.map((q) => q.id)).toEqual(["H-A", "H-B"]);
    expect(d).toMatchObject({ opening: null, deadline: "Termin: 7 marca, zostało 25 dni" });
  });

  it("Świeżątko przed startem widzi datę, a zadań i zdjęć do nich nie otworzy", async () => {
    const r = repo();
    await acceptConsent(r, TRIAL, at("2027-03-13"));
    const d = await getDashboard(r, TRIAL, at("2027-03-13"));
    expect(d).toMatchObject({ quests: [], deadline: null, surveyOpen: false, opening: "Twoje questy ruszają 30 marca. Czas na nie będzie do 13 kwietnia." });
    expect(d.guide.text).not.toMatch(/dopiero powstają|wszystkie questy/);
    expect(d.committees).toEqual([{ id: "HR", total: 0, submitted: 0 }]);
    await expect(getQuest(r, TRIAL, "H-S1", at("2027-03-13"))).rejects.toBeInstanceOf(UserError);
    await expect(submitQuest(r, TRIAL, { questId: "H-S1", confidence: 3, text: "Dość długa odpowiedź" }, at("2027-03-13"))).rejects.toBeInstanceOf(UserError);
    await expect(findMaterialFile(r, TRIAL, "quest", "H-S1", at("2027-03-13"))).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("od startu Świeżątko robi swoje zadania i nie dostaje pełnej Matrycy", async () => {
    const r = repo();
    await acceptConsent(r, TRIAL, at("2027-03-30"));
    const d = await getDashboard(r, TRIAL, at("2027-03-30"));
    expect(d.quests.map((q) => q.id)).toEqual(["H-S1", "H-S2"]);
    expect(d).toMatchObject({ opening: null, deadline: "Termin: 13 kwietnia, zostało 14 dni" });
    await submitQuest(r, TRIAL, { questId: "H-S1", confidence: 3, text: "Dość długa odpowiedź" }, at("2027-03-30"));
    await submitQuest(r, TRIAL, { questId: "H-S2", confidence: 3, text: "Dość długa odpowiedź" }, at("2027-03-31"));
    const after = await getDashboard(r, TRIAL, at("2027-03-31"));
    expect(after).toMatchObject({ submitted: 2, surveyOpen: true });
    await expect(getQuest(r, TRIAL, "H-A", at("2027-03-31"))).rejects.toBeInstanceOf(UserError);
    await expect(findMaterialFile(r, TRIAL, "quest", "H-A", at("2027-03-31"))).rejects.toBeInstanceOf(ForbiddenError);
    expect(await findMaterialFile(r, TRIAL, "quest", "H-S1", at("2027-03-31"))).toBeTruthy();
    expect((await getDevelopmentCard(r, TRIAL)).pendingQuests).toBe(2);
  });

  it("powitanie przed startem podaje datę", () => {
    const text = welcomeText([{ id: "HR", total: 0, submitted: 0 }], 0, "Twoje questy ruszają 30 marca.");
    expect(text).toContain("Twoje questy ruszają 30 marca.");
    expect(text).not.toContain("jeszcze powstają");
  });
});

describe("przypomnienia", () => {
  const to = async (day: string) => (await planReminders(repo(), at(day))).map((m) => m.to);
  it("każda grupa dostaje mail przed swoim terminem", async () => {
    expect(await to("2027-03-04")).toEqual(expect.arrayContaining([FRESH, HELPER, LEAD]));
    expect(await to("2027-03-04")).not.toContain(TRIAL);
    expect(await to("2027-04-10")).toEqual([TRIAL]);
  });
  it("podaje liczbę zadań i termin tej grupy", async () => {
    const mail = (await planReminders(repo(), at("2027-04-10")))[0];
    expect(mail.body).toContain("Masz jeszcze 2 questy do oddania. Termin mija 13 kwietnia.");
  });
  it("przed startem nie przypomina", async () => {
    const plan = await planReminders(repo({ trialStart: "2027-04-12" }), at("2027-04-10"));
    expect(plan.map((m) => m.to)).not.toContain(TRIAL);
  });
});

describe("ocenianie i widoki Zarządu", () => {
  const withWork = () => repo().seed("submissions", [sub("s1", TRIAL, "H-S1"), sub("s2", FRESH, "H-A")]);

  it("oceniający wie, że praca jest od Świeżątka, ale nie od kogo", async () => {
    const r = withWork();
    const q = await getReviewQueue(r, LEAD);
    expect(q.groups.map((g) => [g.questId, g.trial])).toEqual([["H-A", false], ["H-B", false], ["H-S1", true], ["H-S2", true]]);
    const s = await getSubmissionForReview(r, LEAD, "s1");
    expect(s.trial).toBe(true);
    expect(JSON.stringify(s)).not.toMatch(/Tola|swiezatko@/);
    expect((await getSubmissionForReview(r, LEAD, "s2")).trial).toBe(false);
  });

  it("pomagający ocenia Świeżątka od razu, bo sam tych zadań nie robi", async () => {
    const r = withWork();
    const groups = (await getReviewQueue(r, HELPER)).groups;
    expect(groups.find((g) => g.questId === "H-S1")).toMatchObject({ locked: false, pending: [{ id: "s1" }] });
    expect(groups.find((g) => g.questId === "H-A")).toMatchObject({ locked: true });
    const mail = (await planReminders(r, at("2027-04-20"))).find((m) => m.to === HELPER && m.action === "REMINDER:REVIEW");
    expect(mail?.subject).toContain("1 praca czeka");
  });

  it("Świeżątko nie pomaga w ocenianiu", async () => {
    const r = repo();
    const input = { email: `nowa${D}`, fullName: "Nowa Osoba", track: "ŚWIEŻĄTKO" as const, committee: "HR" as const };
    await expect(addMember(r, LEAD, { ...input, canReview: true })).rejects.toThrow(/Świeżątk/);
    await addMember(r, LEAD, { ...input, canReview: false });
    expect((await r.readAll("members")).at(-1)).toMatchObject({ track: "ŚWIEŻĄTKO", roles: "UCZESTNIK" });
    await expect(setReviewHelper(r, LEAD, { email: TRIAL, committee: "HR", on: true })).rejects.toThrow(/Świeżątk/);
  });

  it("strona sprawdzania treści oznacza zadania Świeżątek i daje je na końcu", async () => {
    expect((await getContentReview(repo(), LEAD)).quests.map((q) => [q.id, q.trial])).toEqual([
      ["H-A", false], ["H-B", false], ["H-S1", true], ["H-S2", true],
    ]);
  });

  it("postęp liczy obie grupy osobno", async () => {
    const p = await getPilotProgress(withWork(), ADMIN);
    expect(p.committees.map((c) => [c.committee, c.trial, c.totalQuests, c.people.length])).toEqual([["HR", false, 2, 3], ["HR", true, 2, 1]]);
    expect(p.committees[1].people).toEqual([{ name: "Tola Próbna", submitted: 1 }]);
  });

  it("heatmapa nie miesza prostszych zadań Świeżątek z resztą", async () => {
    expect((await getHeatmap(repo(), LEAD)).participants).toBe(3);
  });
});

describe("ustawienia: daty Świeżątek", () => {
  const NOW = at("2027-01-10");
  const dates = { start: "2027-03-30", deadline: "2027-04-13" };
  it("superadmin zapisuje i usuwa obie daty, ogólny termin zostaje", async () => {
    const r = repo({ trialStart: "", trialDeadline: "" });
    await saveTrialDates(r, ADMIN, dates, NOW);
    expect(await getSettings(r, ADMIN, true)).toMatchObject({ deadline: "2027-03-07", trialStart: dates.start, trialDeadline: dates.deadline });
    expect((await r.readAll("log")).at(-1)).toMatchObject({ action: "SETTINGS:TRIAL_DATES", object: "2027-03-30..2027-04-13" });
    await saveTrialDates(r, ADMIN, { start: "", deadline: "" }, NOW);
    expect(await getSettings(r, ADMIN, true)).toMatchObject({ trialStart: "", trialDeadline: "" });
  });
  it.each([
    [{ start: "2027-03-30", deadline: "" }],
    [{ start: "", deadline: "2027-04-13" }],
    [{ start: "2027-04-13", deadline: "2027-03-30" }],
    [{ start: "2027-02-30", deadline: "2027-04-13" }],
    [{ start: "2026-12-01", deadline: "2026-12-10" }],
  ])("odrzuca %o", async (input) => {
    await expect(saveTrialDates(repo(), ADMIN, input, NOW)).rejects.toBeInstanceOf(UserError);
  });
  it("w trakcie zadań da się przedłużyć termin", async () => {
    const r = repo();
    await saveTrialDates(r, ADMIN, { start: "2027-03-30", deadline: "2027-04-20" }, at("2027-04-05"));
    expect((await r.readAll("config"))[0].trialDeadline).toBe("2027-04-20");
  });
  it("Członek Zarządu ich nie zmienia", async () => {
    await expect(saveTrialDates(repo(), LEAD, dates, NOW)).rejects.toBeInstanceOf(ForbiddenError);
  });
});
