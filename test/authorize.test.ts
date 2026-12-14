import { describe, expect, it } from "vitest";
import {
  authorize,
  decide,
  ForbiddenError,
  loadActor,
} from "../src/lib/auth/authorize.ts";
import { isAllowedGoogleIdentity } from "../src/lib/auth/identity.ts";
import { MemoryRepository } from "../src/lib/repo/repository.ts";

const DOMAIN = "samorzad.ue.wroc.pl";

function makeRepo() {
  return new MemoryRepository()
    .seed("config", [{ superadmins: "admin@samorzad.ue.wroc.pl", semester: "2026/27L" }])
    .seed("members", [
      { email: "ala.uczestniczka@samorzad.ue.wroc.pl", committee: "PROMOCJA", roles: "UCZESTNIK", active: "TRUE" },
      { email: "rev.promocja@samorzad.ue.wroc.pl", committee: "PROMOCJA", roles: "REVIEWER", active: "TRUE" },
      { email: "rev.hr@samorzad.ue.wroc.pl", committee: "HR", roles: "REVIEWER", active: "TRUE" },
      { email: "zastepca.promocja@samorzad.ue.wroc.pl", committee: "PROMOCJA", roles: "UCZESTNIK,ZASTEPCA_REVIEWERA", active: "TRUE" },
      { email: "nieaktywny@samorzad.ue.wroc.pl", committee: "PROMOCJA", roles: "UCZESTNIK", active: "FALSE" },
    ]);
}

describe("authorize: testy negatywne", () => {
  it("odrzuca niezalogowanego", async () => {
    await expect(authorize(makeRepo(), null, { role: "participant" })).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("odrzuca osobę spoza tabeli Członkowie i zapisuje to w Log", async () => {
    const repo = makeRepo();
    await expect(
      authorize(repo, "obcy@samorzad.ue.wroc.pl", { role: "participant" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
    const log = await repo.readAll("log");
    expect(log).toHaveLength(1);
    expect(log[0].action).toBe("DENIED:participant:not_participant");
    expect(log[0].email).toBe("obcy@samorzad.ue.wroc.pl");
  });

  it("odrzuca osobę nieaktywną", async () => {
    await expect(
      authorize(makeRepo(), "nieaktywny@samorzad.ue.wroc.pl", { role: "participant" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("uczestnik nie ma uprawnień reviewera ani superadmina", async () => {
    const repo = makeRepo();
    const email = "ala.uczestniczka@samorzad.ue.wroc.pl";
    await expect(authorize(repo, email, { role: "reviewer", committee: "PROMOCJA" })).rejects.toThrow();
    await expect(authorize(repo, email, { role: "superadmin" })).rejects.toThrow();
  });

  it("reviewer innej Komisji dostaje odmowę", async () => {
    await expect(
      authorize(makeRepo(), "rev.hr@samorzad.ue.wroc.pl", { role: "reviewer", committee: "PROMOCJA" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("reviewer nie jest uczestnikiem", async () => {
    await expect(
      authorize(makeRepo(), "rev.promocja@samorzad.ue.wroc.pl", { role: "participant" }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("zastępca reviewera ma uprawnienia tylko w swojej Komisji", async () => {
    const repo = makeRepo();
    const email = "zastepca.promocja@samorzad.ue.wroc.pl";
    await expect(authorize(repo, email, { role: "reviewer", committee: "PROMOCJA" })).resolves.toBeDefined();
    await expect(authorize(repo, email, { role: "reviewer", committee: "HR" })).rejects.toThrow();
  });

  it("rozpoznaje e-mail bez względu na wielkość liter", async () => {
    const actor = await loadActor(makeRepo(), "  REV.HR@Samorzad.UE.wroc.pl ");
    expect(actor.reviewerOf).toEqual(["HR"]);
  });
});

describe("authorize: ścieżki pozytywne", () => {
  it("uczestnik i reviewer własnej Komisji przechodzą", async () => {
    const repo = makeRepo();
    await expect(authorize(repo, "ala.uczestniczka@samorzad.ue.wroc.pl", { role: "participant" })).resolves.toBeDefined();
    await expect(authorize(repo, "rev.hr@samorzad.ue.wroc.pl", { role: "reviewer", committee: "HR" })).resolves.toBeDefined();
  });

  it("superadmin ma dostęp reviewera do każdej Komisji, ale nie jest uczestnikiem", async () => {
    const actor = await loadActor(makeRepo(), "admin@samorzad.ue.wroc.pl");
    expect(decide(actor, { role: "superadmin" })).toEqual({ ok: true });
    expect(decide(actor, { role: "reviewer", committee: "FINANSE" })).toEqual({ ok: true });
    expect(decide(actor, { role: "participant" }).ok).toBe(false);
  });
});

describe("isAllowedGoogleIdentity", () => {
  it("przepuszcza konto z domeny z potwierdzonym e-mailem", () => {
    expect(isAllowedGoogleIdentity({ email: "a@samorzad.ue.wroc.pl", email_verified: true, hd: DOMAIN }, DOMAIN)).toBe(true);
  });
  it("odrzuca konto prywatne, brak hd i niepotwierdzony e-mail", () => {
    expect(isAllowedGoogleIdentity({ email: "a@gmail.com", email_verified: true }, DOMAIN)).toBe(false);
    expect(isAllowedGoogleIdentity({ email: "a@samorzad.ue.wroc.pl", email_verified: true }, DOMAIN)).toBe(false);
    expect(isAllowedGoogleIdentity({ email: "a@samorzad.ue.wroc.pl", email_verified: false, hd: DOMAIN }, DOMAIN)).toBe(false);
  });
  it("odrzuca podobną domenę", () => {
    expect(isAllowedGoogleIdentity({ email: "a@evil-samorzad.ue.wroc.pl", email_verified: true, hd: "evil-samorzad.ue.wroc.pl" }, DOMAIN)).toBe(false);
  });
});
