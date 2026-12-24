import { describe, expect, it } from "vitest";
import { ForbiddenError, authorize, committeesOf, loadActor } from "../src/lib/auth/authorize.ts";
import { MemoryRepository } from "../src/lib/repo/repository.ts";
import { getBadges } from "../src/lib/services/badges.ts";
import { getDeclarations, getDevelopmentCard, getHeatmap, saveDeclarations } from "../src/lib/services/development.ts";
import { UserError, acceptConsent, getDashboard, getQuest, submitQuest } from "../src/lib/services/participant.ts";
import { getPilotProgress, getSurveyState, submitSurvey } from "../src/lib/services/pilot.ts";
import { planReminders } from "../src/lib/services/reminders.ts";

const BOTH = "obie@samorzad.ue.wroc.pl";
const ONE = "jedna@samorzad.ue.wroc.pl";
const DEPUTY = "zastepca@samorzad.ue.wroc.pl";
const ADMIN = "admin@samorzad.ue.wroc.pl";
const DAY1 = new Date("2027-01-11T10:00:00Z");
const DAY2 = new Date("2027-01-12T10:00:00Z");

const quest = (id: string, committee: string, order: string) => ({
  id, committee, order, title: id, prompt: "x", answerType: "TEKST", minutes: "10", gradingMode: "RUBRYKA", active: "TRUE",
});
const text = "Odpowiedź na zadanie testowe.";

function repo() {
  return new MemoryRepository()
    .seed("config", [{ superadmins: ADMIN, semester: "2026/27L", clauseVersion: "v1", deadline: "2027-01-14" }])
    .seed("members", [
      { email: BOTH, fullName: "Ola Obie", committee: "Promocja, HR", roles: "UCZESTNIK", active: "TRUE" },
      { email: ONE, fullName: "Jan Jedna", committee: "PROMOCJA", roles: "UCZESTNIK", active: "TRUE" },
      { email: DEPUTY, fullName: "Zoe Zastępca", committee: "PROMOCJA; HR", roles: "UCZESTNIK,ZASTEPCA_REVIEWERA", active: "TRUE" },
    ])
    .seed("quests", [quest("P-1", "PROMOCJA", "1"), quest("P-2", "PROMOCJA", "2"), quest("H-1", "HR", "1"), quest("K-1", "KZ", "1")])
    .seed("competencies", [
      { id: "PR-1", committee: "PROMOCJA", cluster: "c", name: "Foto", method: "DEKLARACJA" },
      { id: "HR-1", committee: "HR", cluster: "c", name: "Mediacje", method: "DEKLARACJA" },
    ]);
}

async function consented() {
  const r = repo();
  await acceptConsent(r, BOTH, DAY1);
  return r;
}

describe("lista Komisji", () => {
  it("rozdziela po przecinku i średniku, bez powtórzeń", () => {
    expect(committeesOf(" Promocja, HR ;promocja,")).toEqual(["PROMOCJA", "HR"]);
    expect(committeesOf("")).toEqual([]);
  });

  it("reviewer ocenia tylko w głównej Komisji", async () => {
    const r = repo();
    expect((await loadActor(r, DEPUTY)).reviewerOf).toEqual(["PROMOCJA"]);
    await expect(authorize(r, DEPUTY, { role: "reviewer", committee: "HR" })).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("questy w kilku Komisjach", () => {
  it("domyślnie pokazuje główną Komisję, a drugą po wyborze", async () => {
    const r = await consented();
    const main = await getDashboard(r, BOTH, DAY1);
    expect(main.committee).toBe("PROMOCJA");
    expect(main.quests.map((q) => q.id)).toEqual(["P-1", "P-2"]);
    expect(main.committees).toEqual([
      { id: "PROMOCJA", submitted: 0, total: 2 },
      { id: "HR", submitted: 0, total: 1 },
    ]);
    expect((await getDashboard(r, BOTH, DAY1, "hr")).quests.map((q) => q.id)).toEqual(["H-1"]);
  });

  it("cudza Komisja w adresie nic nie odsłania", async () => {
    const r = await consented();
    expect((await getDashboard(r, BOTH, DAY1, "KZ")).committee).toBe("PROMOCJA");
    await expect(getQuest(r, BOTH, "K-1", DAY1)).rejects.toBeInstanceOf(UserError);
    await expect(submitQuest(r, BOTH, { questId: "K-1", confidence: 3, text }, DAY1)).rejects.toBeInstanceOf(UserError);
    await acceptConsent(r, ONE, DAY1);
    await expect(getQuest(r, ONE, "H-1", DAY1)).rejects.toBeInstanceOf(UserError);
  });

  it("limit jednego questa dziennie liczy się osobno w każdej Komisji, a punkty są wspólne", async () => {
    const r = await consented();
    await submitQuest(r, BOTH, { questId: "P-1", confidence: 3, text }, DAY1);
    await expect(submitQuest(r, BOTH, { questId: "P-2", confidence: 3, text }, DAY1)).rejects.toThrow(/jutro/);
    expect((await getQuest(r, BOTH, "H-1", DAY1)).committee).toBe("HR");
    await submitQuest(r, BOTH, { questId: "H-1", confidence: 3, text }, DAY1);
    const hr = await getDashboard(r, BOTH, DAY1, "HR");
    expect(hr.submitted).toBe(1);
    expect(hr.points).toBe(60);
    expect((await getDashboard(r, BOTH, DAY1)).points).toBe(60);
  });
});

describe("po questach", () => {
  it("ankieta i odznaka dotyczą ukończonej Komisji", async () => {
    const r = await consented();
    await submitQuest(r, BOTH, { questId: "H-1", confidence: 3, text }, DAY1);
    expect(await getSurveyState(r, BOTH)).toBe("locked");
    expect(await getSurveyState(r, BOTH, "HR")).toBe("open");
    await submitSurvey(r, BOTH, { rating: 5, timeFit: "W SAM RAZ" }, DAY1, "HR");
    expect(await getSurveyState(r, BOTH, "HR")).toBe("done");
    expect(await getSurveyState(r, BOTH)).toBe("locked");
    expect((await r.readAll("feedback"))[0].committee).toBe("HR");
    const badges = (await getBadges(r, BOTH, DAY1)).badges;
    expect(badges.find((b) => b.id === "committee-complete")!.earned).toBe(true);
  });

  it("ankieta sprzed zmiany (bez Komisji w meta) liczy się dla głównej", async () => {
    const r = await consented();
    await submitQuest(r, BOTH, { questId: "P-1", confidence: 3, text }, DAY1);
    await submitQuest(r, BOTH, { questId: "P-2", confidence: 3, text }, DAY2);
    await submitQuest(r, BOTH, { questId: "H-1", confidence: 3, text }, DAY2);
    await r.append("events", { id: "s", email: BOTH, type: "SURVEY", points: "10", at: DAY2.toISOString(), meta: '{"semester":"2026/27L"}' });
    expect(await getSurveyState(r, BOTH)).toBe("done");
    expect(await getSurveyState(r, BOTH, "HR")).toBe("open");
  });

  it("karta i deklaracje są osobne dla każdej Komisji", async () => {
    const r = await consented();
    expect((await getDevelopmentCard(r, BOTH, "HR")).competencies.map((c) => c.id)).toEqual(["HR-1"]);
    expect((await getDevelopmentCard(r, BOTH)).competencies.map((c) => c.id)).toEqual(["PR-1"]);
    expect((await getDeclarations(r, BOTH, "HR")).items.map((i) => i.competencyId)).toEqual(["HR-1"]);
    await saveDeclarations(r, BOTH, { items: [{ competencyId: "HR-1", experience: "PODSTAWY", wantsToGrow: true }] }, DAY1);
    expect((await getDeclarations(r, BOTH, "HR")).done).toBe(true);
    expect((await getDeclarations(r, BOTH)).done).toBe(false);
    await expect(
      saveDeclarations(r, ONE, { items: [{ competencyId: "HR-1", experience: "PODSTAWY", wantsToGrow: true }] }, DAY1),
    ).rejects.toBeInstanceOf(UserError);
  });
});

describe("widoki zbiorcze", () => {
  it("osoba liczy się w każdej swojej Komisji", async () => {
    const r = repo();
    const p = await getPilotProgress(r, ADMIN);
    expect(p.committees.find((c) => c.committee === "HR")!.people.map((x) => x.name)).toEqual(["Ola Obie", "Zoe Zastępca"]);
    expect(p.committees.find((c) => c.committee === "PROMOCJA")!.people).toHaveLength(3);
    expect((await getHeatmap(r, ADMIN, "HR")).participants).toBe(2);
  });

  it("przypomnienie liczy questy ze wszystkich Komisji w jednym mailu", async () => {
    const mails = (await planReminders(repo(), DAY1)).filter((m) => m.to === BOTH);
    expect(mails).toHaveLength(1);
    expect(mails[0].body).toContain("3 quest");
  });
});
