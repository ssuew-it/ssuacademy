import { describe, expect, it } from "vitest";
import { ForbiddenError } from "../src/lib/auth/authorize.ts";
import { MemoryRepository } from "../src/lib/repo/repository.ts";
import { PROMOCJA_QUESTS } from "../src/lib/seed/promocja.ts";
import {
  UserError,
  acceptConsent,
  getDashboard,
  getQuest,
  getShellStats,
  shellStatsOf,
  submitQuest,
} from "../src/lib/services/participant.ts";

const ALA = "ala@samorzad.ue.wroc.pl";
const HR_PERSON = "hr@samorzad.ue.wroc.pl";
const REV = "rev@samorzad.ue.wroc.pl";

function repo() {
  return new MemoryRepository()
    .seed("config", [{ superadmins: "admin@samorzad.ue.wroc.pl", semester: "2026/27L", clauseVersion: "v1" }])
    .seed("members", [
      { email: ALA, fullName: "Ala Testowa", committee: "PROMOCJA", roles: "UCZESTNIK", active: "TRUE" },
      { email: HR_PERSON, fullName: "Hania HR", committee: "HR", roles: "UCZESTNIK", active: "TRUE" },
      { email: REV, committee: "PROMOCJA", roles: "REVIEWER", active: "TRUE" },
    ])
    .seed("quests", [
      ...PROMOCJA_QUESTS,
      { id: "H-A", committee: "HR", order: "1", title: "Scenariusz", prompt: "x", answerType: "TEKST", minutes: "10", gradingMode: "RUBRYKA", active: "TRUE" },
    ]);
}

const DAY1 = new Date("2026-12-14T10:00:00Z");
const DAY2 = new Date("2026-12-15T10:00:00Z");
const good = { questId: "P-A", confidence: 3, link: "https://canva.com/design/abc", text: "Wpadajcie na wydarzenie! Zapisy w linku." };

describe("dashboard uczestnika", () => {
  it("pokazuje tylko questy własnej Komisji i pierwszy jako otwarty", async () => {
    const d = await getDashboard(repo(), ALA, DAY1);
    expect(d.quests.map((q) => q.id)).toEqual(["P-A", "P-B", "P-C", "P-D", "P-E"]);
    expect(d.quests[0].lock.state).toBe("open");
    expect(d.quests[1].lock.state).toBe("locked_order");
    expect(d.estimatedMinutes).toBe(65);
  });
  it("uczestnik HR nie widzi questów Promocji", async () => {
    const d = await getDashboard(repo(), HR_PERSON, DAY1);
    expect(d.quests.map((q) => q.id)).toEqual(["H-A"]);
  });
  it("reviewer i obca osoba dostają odmowę", async () => {
    await expect(getDashboard(repo(), REV, DAY1)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(getDashboard(repo(), "obcy@samorzad.ue.wroc.pl", DAY1)).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("zgoda", () => {
  it("jest idempotentna, daje 10 pkt i wstępnie wypełnia pasek", async () => {
    const r = repo();
    await acceptConsent(r, ALA, DAY1);
    await acceptConsent(r, ALA, DAY1);
    const d = await getDashboard(r, ALA, DAY1);
    expect(d.consented).toBe(true);
    expect(d.points).toBe(10);
    expect(d.progress).toBeGreaterThan(0);
  });
  it("zmiana wersji klauzuli wymaga ponownej zgody", async () => {
    const r = repo();
    await acceptConsent(r, ALA, DAY1);
    r.seed("config", [{ superadmins: "admin@samorzad.ue.wroc.pl", semester: "2026/27L", clauseVersion: "v2" }]);
    expect((await getDashboard(r, ALA, DAY1)).consented).toBe(false);
  });
});

describe("oddawanie questów", () => {
  it("bez zgody nie da się oddać", async () => {
    await expect(submitQuest(repo(), ALA, good, DAY1)).rejects.toBeInstanceOf(UserError);
  });

  it("oddanie zapisuje zgłoszenie, daje 25 pkt i uruchamia cooldown", async () => {
    const r = repo();
    await acceptConsent(r, ALA, DAY1);
    const res = await submitQuest(r, ALA, good, DAY1);
    expect(res.pointsEarned).toBe(25);
    expect(res.guide.pose).toBe("spi"); // cooldown: na dziś wystarczy

    const subs = await r.readAll("submissions");
    expect(subs).toHaveLength(1);
    expect(subs[0]).toMatchObject({ email: ALA, questId: "P-A", confidenceBefore: "3", status: "AWAITING_REVIEW" });

    const d = await getDashboard(r, ALA, DAY1);
    expect(d.points).toBe(35);
    expect(d.quests[1].lock.state).toBe("locked_cooldown");
  });

  it("drugi quest tego samego dnia jest zablokowany, następnego dnia się odblokowuje", async () => {
    const r = repo();
    await acceptConsent(r, ALA, DAY1);
    await submitQuest(r, ALA, good, DAY1);
    await expect(
      submitQuest(r, ALA, { questId: "P-B", confidence: 4, text: "Lead artykułu o wydarzeniu." }, DAY1),
    ).rejects.toThrow(/jutro/);
    const res = await submitQuest(r, ALA, { questId: "P-B", confidence: 4, text: "Lead artykułu o wydarzeniu." }, DAY2);
    expect(res.pointsEarned).toBe(25);
  });

  it("nie da się oddać questa przed poprzednim ani oddać dwa razy", async () => {
    const r = repo();
    await acceptConsent(r, ALA, DAY1);
    await expect(
      submitQuest(r, ALA, { questId: "P-C", confidence: 2, text: "Za wcześnie na ten quest." }, DAY1),
    ).rejects.toThrow(/poprzednim/);
    await submitQuest(r, ALA, good, DAY1);
    await expect(submitQuest(r, ALA, good, DAY2)).rejects.toThrow(/już oddany/);
  });

  it("nie da się oddać questa cudzej Komisji", async () => {
    const r = repo();
    await acceptConsent(r, ALA, DAY1);
    await expect(
      submitQuest(r, ALA, { questId: "H-A", confidence: 3, text: "Quest z innej Komisji." }, DAY1),
    ).rejects.toBeInstanceOf(UserError);
    await expect(getQuest(r, ALA, "H-A", DAY1)).rejects.toBeInstanceOf(UserError);
  });

  it("waliduje części odpowiedzi", async () => {
    const r = repo();
    await acceptConsent(r, ALA, DAY1);
    await expect(submitQuest(r, ALA, { ...good, link: "nie-link" }, DAY1)).rejects.toThrow(/link/i);
    await expect(submitQuest(r, ALA, { ...good, text: "krótko" }, DAY1)).rejects.toThrow(/więcej/);
    await expect(submitQuest(r, ALA, { ...good, confidence: 9 }, DAY1)).rejects.toBeInstanceOf(UserError);
    expect(await r.readAll("submissions")).toHaveLength(0);
  });

  it("odmawia osobie bez roli uczestnika i zapisuje to w Log", async () => {
    const r = repo();
    await expect(submitQuest(r, REV, good, DAY1)).rejects.toBeInstanceOf(ForbiddenError);
    expect((await r.readAll("log"))[0].action).toMatch(/^DENIED:participant/);
  });
});

describe("statystyki górnego paska", () => {
  it("przed zgodą: zero punktów, zero postępu, seria nieaktywna", async () => {
    const stats = shellStatsOf(await getDashboard(repo(), ALA, DAY1));
    expect(stats.points).toBe(0);
    expect(stats.progress).toBe(0);
    expect(stats.streak.alive).toBe(false);
  });

  it("po oddaniu questa: punkty i postęp zgodne z dashboardem", async () => {
    const r = repo();
    await acceptConsent(r, ALA, DAY1);
    await submitQuest(r, ALA, good, DAY1);
    const d = await getDashboard(r, ALA, DAY1);
    const stats = shellStatsOf(d);
    expect(stats.points).toBe(d.points);
    expect(stats.points).toBeGreaterThan(0);
    expect(stats.progress).toBeGreaterThan(0);
  });

  it("Komisja bez aktywnych questów: postęp 0 i brak wyjątku", async () => {
    const r = new MemoryRepository()
      .seed("config", [{ superadmins: "admin@samorzad.ue.wroc.pl", semester: "2026/27L", clauseVersion: "v1" }])
      .seed("members", [{ email: ALA, fullName: "Ala Testowa", committee: "PUSTA", roles: "UCZESTNIK", active: "TRUE" }]);
    const stats = await getShellStats(r, ALA, DAY1);
    expect(stats.progress).toBe(0);
    expect(Number.isNaN(stats.progress)).toBe(false);
  });

  it("zgoda: consented false przed, true po zgodzie", async () => {
    const r = repo();
    expect(shellStatsOf(await getDashboard(r, ALA, DAY1)).consented).toBe(false);
    await acceptConsent(r, ALA, DAY1);
    expect(shellStatsOf(await getDashboard(r, ALA, DAY1)).consented).toBe(true);
  });

  it("po zgodzie w Komisji bez questów postęp to 0, nie 100%", async () => {
    const r = new MemoryRepository()
      .seed("config", [{ superadmins: "admin@samorzad.ue.wroc.pl", semester: "2026/27L", clauseVersion: "v1" }])
      .seed("members", [{ email: ALA, fullName: "Ala Testowa", committee: "PUSTA", roles: "UCZESTNIK", active: "TRUE" }]);
    await acceptConsent(r, ALA, DAY1);
    const stats = await getShellStats(r, ALA, DAY1);
    expect(stats.consented).toBe(true);
    expect(stats.progress).toBe(0);
  });

  it("getShellStats odmawia nieznanemu e-mailowi", async () => {
    await expect(getShellStats(repo(), "obcy@example.com", DAY1)).rejects.toBeInstanceOf(ForbiddenError);
  });
});
