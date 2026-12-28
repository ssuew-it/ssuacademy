import { describe, expect, it } from "vitest";
import { ForbiddenError, loadActor } from "../src/lib/auth/authorize.ts";
import { MemoryRepository } from "../src/lib/repo/repository.ts";
import { addMember, getRoster, removeMember, setReviewHelper, type AddMemberInput } from "../src/lib/services/members.ts";

const D = "@samorzad.ue.wroc.pl";
const ADMIN = `admin${D}`;
const BOARD = `zarzad${D}`;
const OTHER = `zarzad.kz${D}`;
const DELEGATE = `delegat${D}`;
const ANNA = `anna${D}`;
const MULTI = `multi${D}`;
const GONE = `byly${D}`;

function repo() {
  return new MemoryRepository()
    .seed("config", [{ semester: "2026/27L", superadmins: ADMIN, clauseVersion: "v1" }])
    .seed("members", [
      { email: BOARD, fullName: "Zofia Zarząd", committee: "HR", roles: "REVIEWER, UCZESTNIK", active: "TRUE" },
      { email: OTHER, fullName: "Karol Kazet", committee: "KZ", roles: "REVIEWER", active: "TRUE" },
      { email: DELEGATE, fullName: "Dora Delegat", committee: "HR", roles: "UCZESTNIK,ZASTEPCA_REVIEWERA", active: "TRUE" },
      { email: ANNA, fullName: "Anna Nowak", committee: "HR", roles: "UCZESTNIK", active: "TRUE" },
      { email: MULTI, fullName: "Maja Multi", committee: "KZ, HR", roles: "UCZESTNIK,ZASTEPCA_REVIEWERA", active: "TRUE" },
      { email: GONE, fullName: "Bogdan Były", committee: "KZ", roles: "REVIEWER", active: "FALSE" },
    ]);
}
const person = (over: Partial<AddMemberInput> = {}): AddMemberInput => ({
  email: `nowa${D}`, fullName: "Nowa Osoba", track: "ŚWIEŻAK", canReview: false, committee: "HR", ...over,
});
const row = async (r: MemoryRepository, email: string) => (await r.readAll("members")).filter((m) => m.email === email);

describe("lista osób w Komisji", () => {
  it("Członek Zarządu widzi tylko aktywne osoby swojej Komisji, także gdy prosi o cudzą", async () => {
    const roster = await getRoster(repo(), BOARD, "KZ");
    expect(roster.committee).toBe("HR");
    expect(roster.people.map((p) => p.email).sort()).toEqual([ANNA, DELEGATE, MULTI, BOARD].sort());
  });

  it("superadmin wybiera Komisję", async () => {
    expect((await getRoster(repo(), ADMIN, "KZ")).people.map((p) => p.email).sort()).toEqual([MULTI, OTHER].sort());
  });

  it("uczestnik i osoba oddelegowana nie mają dostępu", async () => {
    await expect(getRoster(repo(), ANNA)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(getRoster(repo(), DELEGATE)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(addMember(repo(), DELEGATE, person())).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("dodawanie osoby", () => {
  it("nowa osoba może się zalogować jako uczestnik, a zapis trafia do Logu", async () => {
    const r = repo();
    await addMember(r, BOARD, person({ email: ` Nowa${D} ` }));
    const actor = await loadActor(r, `nowa${D}`);
    expect(actor.isParticipant).toBe(true);
    expect(actor.committees).toEqual(["HR"]);
    expect(actor.reviewerOf).toEqual([]);
    expect((await row(r, `nowa${D}`))[0]).toMatchObject({ track: "ŚWIEŻAK", joinedSemester: "2026/27L", active: "TRUE" });
    expect((await r.readAll("log")).some((l) => l.action === "MEMBER:ADD" && l.email === BOARD)).toBe(true);
  });

  it("zaznaczone ocenianie daje rolę zastępcy, nigdy pełnego recenzenta", async () => {
    const r = repo();
    await addMember(r, BOARD, person({ canReview: true }));
    expect((await row(r, `nowa${D}`))[0].roles).toBe("UCZESTNIK,ZASTEPCA_REVIEWERA");
  });

  it("odrzuca adres spoza domeny, puste imię i cudzą Komisję", async () => {
    const r = repo();
    await expect(addMember(r, BOARD, person({ email: "ktos@gmail.com" }))).rejects.toThrow(/samorzad\.ue\.wroc\.pl/);
    await expect(addMember(r, BOARD, person({ fullName: " " }))).rejects.toThrow(/imię/i);
    await expect(addMember(r, BOARD, person({ committee: "KZ" }))).rejects.toBeInstanceOf(ForbiddenError);
    expect(await row(r, `nowa${D}`)).toHaveLength(0);
  });

  it("osoba z tej Komisji nie dubluje się", async () => {
    await expect(addMember(repo(), BOARD, person({ email: ANNA }))).rejects.toThrow(/już jest/i);
  });

  it("osoba z innej Komisji dostaje drugą, a główna zostaje", async () => {
    const r = repo();
    await addMember(r, OTHER, person({ email: ANNA, committee: "KZ", canReview: true }));
    const rows = await row(r, ANNA);
    expect(rows).toHaveLength(1);
    expect(rows[0].committee).toBe("HR, KZ");
    // Ocenia się tylko w głównej Komisji, więc obca Komisja nie nadaje tu uprawnień.
    expect(rows[0].roles).toBe("UCZESTNIK");
  });

  it("powrót nieaktywnej osoby nie przywraca dawnych uprawnień", async () => {
    const r = repo();
    await addMember(r, BOARD, person({ email: GONE, fullName: "Bogdan Były" }));
    const rows = await row(r, GONE);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ committee: "HR", roles: "UCZESTNIK", active: "TRUE" });
  });

  it("Członka Zarządu nie da się dopisać do Komisji z aplikacji", async () => {
    await expect(addMember(repo(), BOARD, person({ email: OTHER }))).rejects.toThrow(/arkusz/i);
  });
});

describe("zmiany i usuwanie", () => {
  it("usunięcie z jedynej Komisji wyłącza konto, a wiersz zostaje", async () => {
    const r = repo();
    await removeMember(r, BOARD, { email: ANNA, committee: "HR" });
    expect((await row(r, ANNA))[0].active).toBe("FALSE");
    expect((await loadActor(r, ANNA)).isParticipant).toBe(false);
  });

  it("wyłącza też powtórzony wiersz tej samej osoby", async () => {
    const r = repo();
    await r.append("members", { email: ANNA, fullName: "Anna Nowak", committee: "HR", roles: "UCZESTNIK", active: "TRUE" });
    await removeMember(r, BOARD, { email: ANNA, committee: "HR" });
    expect((await loadActor(r, ANNA)).member).toBeNull();
  });

  it("usunięcie z drugiej Komisji nie rusza głównej", async () => {
    const r = repo();
    await removeMember(r, BOARD, { email: MULTI, committee: "HR" });
    expect((await row(r, MULTI))[0]).toMatchObject({ committee: "KZ", roles: "UCZESTNIK,ZASTEPCA_REVIEWERA", active: "TRUE" });
  });

  it("usunięcie z głównej Komisji nie daje oceniania w następnej", async () => {
    const r = repo();
    await removeMember(r, OTHER, { email: MULTI, committee: "KZ" });
    expect((await row(r, MULTI))[0]).toMatchObject({ committee: "HR", roles: "UCZESTNIK", active: "TRUE" });
  });

  it("nie można usunąć siebie, Członka Zarządu ani osoby spoza Komisji", async () => {
    const r = repo();
    await expect(removeMember(r, BOARD, { email: BOARD, committee: "HR" })).rejects.toThrow(/arkusz/i);
    await expect(removeMember(r, ADMIN, { email: OTHER, committee: "KZ" })).rejects.toThrow(/arkusz/i);
    await expect(removeMember(r, OTHER, { email: ANNA, committee: "KZ" })).rejects.toThrow(/nie ma/i);
  });

  it("włącza i wyłącza pomoc w ocenianiu, ale tylko w głównej Komisji osoby", async () => {
    const r = repo();
    await setReviewHelper(r, BOARD, { email: ANNA, committee: "HR", on: true });
    expect((await loadActor(r, ANNA)).reviewerOf).toEqual(["HR"]);
    await setReviewHelper(r, BOARD, { email: ANNA, committee: "HR", on: false });
    expect((await loadActor(r, ANNA)).reviewerOf).toEqual([]);
    await expect(setReviewHelper(r, BOARD, { email: MULTI, committee: "HR", on: false })).rejects.toThrow(/główn/i);
  });
});
