import { describe, expect, it } from "vitest";
import { MemoryRepository } from "../src/lib/repo/repository.ts";
import { planReminders, runReminders, type Mailer } from "../src/lib/services/reminders.ts";

const ANNA = "anna@samorzad.ue.wroc.pl";
const BORYS = "borys@samorzad.ue.wroc.pl";
const REV = "rev@samorzad.ue.wroc.pl";

function repo() {
  return new MemoryRepository()
    .seed("config", [{ semester: "2026/27L", deadline: "2027-01-31", clauseVersion: "v1" }])
    .seed("members", [
      { email: ANNA, fullName: "Anna Nowak", committee: "PROMOCJA", roles: "UCZESTNIK", active: "TRUE" },
      { email: BORYS, fullName: "Borys Kowal", committee: "PROMOCJA", roles: "UCZESTNIK", active: "TRUE" },
      { email: REV, committee: "PROMOCJA", roles: "REVIEWER", active: "TRUE" },
    ])
    .seed("quests", [
      { id: "P-A", committee: "PROMOCJA", order: "1", title: "A", active: "TRUE" },
      { id: "P-B", committee: "PROMOCJA", order: "2", title: "B", active: "TRUE" },
    ])
    .seed("submissions", [
      // Borys oddał wszystko, Anna nic.
      { id: "s1", email: BORYS, questId: "P-A", semester: "2026/27L", submittedAt: "2026-12-01T10:00:00Z" },
      { id: "s2", email: BORYS, questId: "P-B", semester: "2026/27L", submittedAt: "2026-12-02T10:00:00Z" },
    ]);
}

const at = (d: string) => new Date(`${d}T10:00:00Z`);

describe("przypomnienia dla uczestników", () => {
  it("nie wysyła nic, gdy do deadline'u jest więcej niż 7 dni", async () => {
    const m = await planReminders(repo(), at("2027-01-10"));
    expect(m.filter((x) => x.to === ANNA)).toHaveLength(0);
  });

  it("wysyła tylko osobom z nieoddanymi questami, z właściwym progiem", async () => {
    const r = repo();
    expect((await planReminders(r, at("2027-01-24"))).map((x) => [x.to, x.action])).toContainEqual([ANNA, "REMINDER:T-7"]);
    expect((await planReminders(r, at("2027-01-28"))).find((x) => x.to === ANNA)?.action).toBe("REMINDER:T-3");
    expect((await planReminders(r, at("2027-01-30"))).find((x) => x.to === ANNA)?.action).toBe("REMINDER:T-1");
    expect((await planReminders(r, at("2027-01-28"))).some((x) => x.to === BORYS)).toBe(false);
  });

  it("po deadline'ie nie przypomina", async () => {
    expect((await planReminders(repo(), at("2027-02-02"))).filter((x) => x.to === ANNA)).toHaveLength(0);
  });

  it("nie powtarza przypomnienia po udanej wysyłce, a nieudanej nie zapisuje", async () => {
    const r = repo();
    const sent: string[] = [];
    const ok: Mailer = { send: async (m) => void sent.push(m.to) };
    await runReminders(r, ok, at("2027-01-28"));
    await runReminders(r, ok, at("2027-01-28"));
    expect(sent.filter((x) => x === ANNA)).toHaveLength(1);

    const r2 = repo();
    const bad: Mailer = { send: async () => { throw new Error("x"); } };
    const res = await runReminders(r2, bad, at("2027-01-28"));
    expect(res.failed).toBeGreaterThan(0);
    expect(await r2.readAll("log")).toHaveLength(0);
  });

  it("bez mailera to próba na sucho: nic nie wysyła ani nie zapisuje", async () => {
    const r = repo();
    const res = await runReminders(r, null, at("2027-01-28"));
    expect(res).toMatchObject({ dryRun: true, sent: 0 });
    expect(await r.readAll("log")).toHaveLength(0);
  });
});

describe("przypomnienia dla reviewerów", () => {
  it("przypomina o zgłoszeniach starszych niż 5 dni, raz na 5 dni", async () => {
    const r = repo();
    const m = await planReminders(r, at("2026-12-20"));
    const rev = m.find((x) => x.to === REV)!;
    expect(rev.action).toBe("REMINDER:REVIEW");
    expect(rev.subject).toContain("2");
    const sent: string[] = [];
    await runReminders(r, { send: async (x) => void sent.push(x.to) }, at("2026-12-20"));
    expect((await planReminders(r, at("2026-12-22"))).some((x) => x.to === REV)).toBe(false);
  });

  it("nie liczy zgłoszeń ocenionych ani świeżych", async () => {
    const r = repo().seed("ratings", [
      { submissionId: "s1", reviewerEmail: REV, criterionId: "x", level: "2" },
      { submissionId: "s2", reviewerEmail: REV, criterionId: "x", level: "2" },
    ]);
    expect((await planReminders(r, at("2026-12-20"))).some((x) => x.to === REV)).toBe(false);
    expect((await planReminders(repo(), at("2026-12-04"))).some((x) => x.to === REV)).toBe(false);
  });
});

describe("przypomnienia dla oddelegowanego recenzenta", () => {
  it("liczy tylko questy, które sam już oddał", async () => {
    const r = repo();
    await r.append("members", { email: "delegat@samorzad.ue.wroc.pl", committee: "PROMOCJA", roles: "UCZESTNIK,ZASTEPCA_REVIEWERA", active: "TRUE" });
    const mail = async () =>
      (await planReminders(r, at("2027-01-10"))).find((m) => m.to.startsWith("delegat") && m.action === "REMINDER:REVIEW");
    expect(await mail()).toBeUndefined();
    await r.append("submissions", { id: "s3", email: "delegat@samorzad.ue.wroc.pl", questId: "P-A", semester: "2026/27L", submittedAt: "2026-12-03T10:00:00Z" });
    expect((await mail())?.subject).toContain("1 zgłoszenie czeka");
  });
});
