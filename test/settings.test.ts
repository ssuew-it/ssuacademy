import { describe, expect, it } from "vitest";
import { ForbiddenError } from "../src/lib/auth/authorize.ts";
import { deadlineLine } from "../src/lib/domain/time.ts";
import { MemoryRepository } from "../src/lib/repo/repository.ts";
import { getDashboard } from "../src/lib/services/participant.ts";
import { getSettings, saveDeadline, sendTestMail } from "../src/lib/services/settings.ts";

const ADMIN = "admin@samorzad.ue.wroc.pl";
const BOARD = "zarzad@samorzad.ue.wroc.pl";
const NOW = new Date("2026-12-28T12:00:00Z");

const repo = () =>
  new MemoryRepository()
    .seed("config", [{ semester: "2026/27L", superadmins: ADMIN, clauseVersion: "v2" }])
    .seed("members", [{ email: BOARD, committee: "HR", roles: "REVIEWER,UCZESTNIK", active: "TRUE" }])
    .seed("log", [
      { timestamp: "2026-12-20T07:00:00Z", email: "x@samorzad.ue.wroc.pl", action: "REMINDER:T-7", object: "2026/27L" },
      { timestamp: "2026-12-21T07:00:00Z", email: "x@samorzad.ue.wroc.pl", action: "MEMBER:ADD", object: "" },
    ]);

describe("ustawienia: termin", () => {
  it("superadmin zapisuje termin, reszta konfiguracji zostaje", async () => {
    const r = repo();
    await saveDeadline(r, ADMIN, { deadline: "2027-01-31" }, NOW);
    const config = await r.readAll("config");
    expect(config).toHaveLength(1);
    expect(config[0]).toMatchObject({ deadline: "2027-01-31", semester: "2026/27L", superadmins: ADMIN, clauseVersion: "v2" });
    expect((await r.readAll("log")).at(-1)).toMatchObject({ action: "SETTINGS:DEADLINE", object: "2027-01-31", email: ADMIN });
  });

  it("pusty termin wyłącza odliczanie", async () => {
    const r = repo();
    await saveDeadline(r, ADMIN, { deadline: "2027-01-31" }, NOW);
    await saveDeadline(r, ADMIN, { deadline: "" }, NOW);
    expect((await r.readAll("config"))[0].deadline).toBe("");
  });

  it("odrzuca datę z przeszłości, nieistniejącą i zły format", async () => {
    for (const deadline of ["2026-12-27", "2027-02-30", "31.01.2027"]) {
      await expect(saveDeadline(repo(), ADMIN, { deadline }, NOW)).rejects.toThrow(/dat/i);
    }
  });

  it("Członek Zarządu nie zmienia terminu ani nie widzi ustawień", async () => {
    await expect(saveDeadline(repo(), BOARD, { deadline: "2027-01-31" }, NOW)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(getSettings(repo(), BOARD, false)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("uczestnik widzi termin na ekranie głównym", async () => {
    const r = repo();
    await saveDeadline(r, ADMIN, { deadline: "2027-01-31" }, NOW);
    expect((await getDashboard(r, BOARD, NOW)).deadline).toBe("Termin: 31 stycznia, zostały 34 dni");
  });
});

describe("opis terminu", () => {
  it.each([
    ["2026-12-28", "Termin mija dziś"],
    ["2026-12-29", "Termin: 29 grudnia, został 1 dzień"],
    ["2026-12-31", "Termin: 31 grudnia, zostały 3 dni"],
    ["2027-01-02", "Termin: 2 stycznia, zostało 5 dni"],
    ["2027-01-09", "Termin: 9 stycznia, zostało 12 dni"],
    ["2026-12-27", "Termin minął 27 grudnia. Nadal możesz oddać questy."],
    ["", null],
    ["jutro", null],
  ])("%s", (deadline, text) => expect(deadlineLine(deadline, "2026-12-28")).toBe(text));
});

describe("ustawienia: poczta", () => {
  it("pokazuje stan skrzynki i ostatnie wysłane przypomnienie", async () => {
    expect(await getSettings(repo(), ADMIN, true)).toEqual({
      semester: "2026/27L", deadline: "", trialStart: "", trialDeadline: "", mailReady: true, lastReminderAt: "2026-12-20T07:00:00Z",
    });
  });

  it("wiadomość próbna idzie tylko do osoby, która ją wysyła", async () => {
    const sent: { to: string }[] = [];
    await sendTestMail(repo(), ADMIN, { send: async (m) => void sent.push(m) });
    expect(sent.map((m) => m.to)).toEqual([ADMIN]);
  });

  it("bez podłączonej skrzynki albo po błędzie mówi, co się stało", async () => {
    await expect(sendTestMail(repo(), ADMIN, null)).rejects.toThrow(/nie jest jeszcze podłączona/i);
    await expect(sendTestMail(repo(), ADMIN, { send: async () => { throw new Error("relay: 200 ERR unauthorized"); } })).rejects.toThrow(/sekret/i);
    await expect(sendTestMail(repo(), BOARD, { send: async () => {} })).rejects.toBeInstanceOf(ForbiddenError);
  });
});
