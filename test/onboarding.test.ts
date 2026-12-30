import { describe, expect, it } from "vitest";
import { welcomeText } from "../src/lib/content/onboarding.ts";
import { MemoryRepository } from "../src/lib/repo/repository.ts";
import { acceptConsent, getDashboard } from "../src/lib/services/participant.ts";

const tab = (id: string, total: number) => ({ id, submitted: 0, total });

describe("tekst powitania", () => {
  it("odmienia liczbę questów", () => {
    expect(welcomeText([tab("PROMOCJA", 1)], 10)).toContain("1 quest,");
    expect(welcomeText([tab("PROMOCJA", 4)], 40)).toContain("4 questy, razem ok. 40 minut");
    expect(welcomeText([tab("PROMOCJA", 5)], 50)).toContain("5 questów");
    expect(welcomeText([tab("PROMOCJA", 12)], 90)).toContain("12 questów");
    expect(welcomeText([tab("PROMOCJA", 22)], 90)).toContain("22 questy");
  });
  it("dopasowuje czasownik do liczby questów", () => {
    expect(welcomeText([tab("PROMOCJA", 1)], 10)).toMatch(/^Czeka na Ciebie 1 quest,/);
    expect(welcomeText([tab("PROMOCJA", 3)], 30)).toMatch(/^Czekają na Ciebie 3 questy,/);
    expect(welcomeText([tab("PROMOCJA", 5)], 50)).toMatch(/^Czeka na Ciebie 5 questów,/);
  });
  it("bez questów nie obiecuje zadań", () => {
    const text = welcomeText([tab("HR", 0)], 0);
    expect(text).toContain("jeszcze powstają");
    expect(text).not.toContain("0");
  });
  it("przy kilku Komisjach wymienia je wszystkie", () => {
    expect(welcomeText([tab("PROMOCJA", 4), tab("HR", 0)], 40)).toContain("Promocja i HR");
    expect(welcomeText([tab("PROMOCJA", 4), tab("HR", 0), tab("KZ", 0)], 40)).toContain("Promocja, HR i Kontakty Zewnętrzne");
  });
});

describe("powracający uczestnik", () => {
  it("rozpoznaje osobę, która zaakceptowała poprzednią klauzulę", async () => {
    const ALA = "ala@samorzad.ue.wroc.pl";
    const now = new Date("2026-12-14T10:00:00Z");
    const config = (clauseVersion: string) => [{ superadmins: "", semester: "2026/27L", clauseVersion }];
    const r = new MemoryRepository()
      .seed("config", config("v1"))
      .seed("members", [{ email: ALA, fullName: "Ala Testowa", committee: "PROMOCJA", roles: "UCZESTNIK", active: "TRUE" }]);
    expect((await getDashboard(r, ALA, now)).returning).toBe(false);
    await acceptConsent(r, ALA, now);
    r.seed("config", config("v2"));
    const d = await getDashboard(r, ALA, now);
    expect(d.consented).toBe(false);
    expect(d.returning).toBe(true);
  });
});
