import { describe, expect, it } from "vitest";
import { ForbiddenError } from "../src/lib/auth/authorize.ts";
import { MemoryRepository } from "../src/lib/repo/repository.ts";
import { getContentReview, saveContentNote } from "../src/lib/services/content-review.ts";
import { getLesson } from "../src/lib/services/learn.ts";
import { UserError } from "../src/lib/services/participant.ts";

const BOARD = "zarzad.hr@samorzad.ue.wroc.pl";
const DEPUTY = "zastepca@samorzad.ue.wroc.pl";
const PERSON = "osoba@samorzad.ue.wroc.pl";
const ADMIN = "admin@samorzad.ue.wroc.pl";
const at = (min: number) => new Date(Date.UTC(2026, 11, 28, 10, min));

function repo() {
  return new MemoryRepository()
    .seed("config", [{ semester: "2026/27L", superadmins: ADMIN }])
    .seed("members", [
      { email: BOARD, fullName: "Zofia Zarząd", committee: "HR", roles: "REVIEWER", active: "TRUE" },
      { email: DEPUTY, fullName: "Zenon Zastępca", committee: "HR", roles: "UCZESTNIK, ZASTEPCA_REVIEWERA", active: "TRUE" },
      { email: PERSON, committee: "HR", roles: "UCZESTNIK", active: "TRUE" },
    ])
    .seed("competencies", [
      { id: "HR-01", committee: "HR", name: "Small talk" },
      { id: "FI-01", committee: "FINANSE", name: "Budżet" },
    ])
    .seed("quests", [
      { id: "H-B", committee: "HR", order: "2", title: "Drugi", prompt: "p", minutes: "10", competencyIds: "HR-01", active: "TRUE" },
      { id: "H-A", committee: "HR", order: "1", title: "Pierwszy", prompt: "p", minutes: "15", competencyIds: "HR-01, HR-99", active: "FALSE" },
      { id: "F-A", committee: "FINANSE", order: "1", title: "Koszt", prompt: "p", active: "FALSE" },
    ])
    .seed("rubrics", [{ questId: "H-A", criterionId: "HA-1", criterion: "Ton", level: "1", levelDescription: "źle", weight: "1" }])
    .seed("scenarios", [
      { id: "H-A-01", questId: "H-A", project: "Gala", message: "m", reviewNote: "klucz", active: "FALSE" },
      { id: "F-A-01", questId: "F-A", project: "Wyjazd", message: "m", reviewNote: "tajne", active: "TRUE" },
    ])
    .seed("modules", [{ id: "M", title: "Moduł", order: "1", active: "FALSE" }])
    .seed("lessons", [{ id: "M-1", moduleId: "M", order: "1", title: "Lekcja", minutes: "3", active: "FALSE" }])
    .seed("steps", [{ lessonId: "M-1", order: "1", type: "KARTA", title: "T", body: "treść" }])
    .seed("contentNotes", []);
}

describe("sprawdzanie treści: dostęp", () => {
  it("Członek Zarządu widzi wyłączone questy swojej Komisji z wariantami i kluczem", async () => {
    const v = await getContentReview(repo(), BOARD);
    expect(v.committee).toBe("HR");
    expect(v.quests.map((q) => [q.id, q.active])).toEqual([["H-A", false], ["H-B", true]]);
    expect(v.quests[0].scenarios[0]).toMatchObject({ reviewNote: "klucz", active: false });
    expect(v.quests[0].criteria[0].name).toBe("Ton");
    expect(v.quests[0].competencies).toEqual(["Small talk", "HR-99"]);
    expect(v.competencies.map((c) => c.name)).toEqual(["Small talk"]);
  });

  it("nie da się podejrzeć cudzej Komisji parametrem adresu", async () => {
    const v = await getContentReview(repo(), BOARD, "FINANSE");
    expect(v.committee).toBe("HR");
    expect(JSON.stringify(v)).not.toContain("tajne");
  });

  it("superadmin wybiera Komisję", async () => {
    expect((await getContentReview(repo(), ADMIN, "FINANSE")).quests.map((q) => q.id)).toEqual(["F-A"]);
  });

  it("uczestnik nie ma wstępu, także gdy jest zastępcą reviewera", async () => {
    await expect(getContentReview(repo(), PERSON)).rejects.toThrow(ForbiddenError);
    await expect(getContentReview(repo(), DEPUTY)).rejects.toThrow(ForbiddenError);
    await expect(getContentReview(repo(), null)).rejects.toThrow(ForbiddenError);
    await expect(saveContentNote(repo(), DEPUTY, { target: "quest:H-A", verdict: "OK" })).rejects.toThrow(ForbiddenError);
  });

  it("podgląd szkicu lekcji działa dla Członka Zarządu, a dla uczestnika nie", async () => {
    expect((await getLesson(repo(), BOARD, "M-1", { preview: true })).preview).toBe(true);
    await expect(getLesson(repo(), DEPUTY, "M-1", { preview: true })).rejects.toThrow(ForbiddenError);
  });
});

describe("sprawdzanie treści: uwagi", () => {
  it("liczy się ostatnia decyzja, a historia zostaje", async () => {
    const r = repo();
    await saveContentNote(r, BOARD, { target: "quest:H-A", verdict: "DO_POPRAWY", text: " Za długie " }, at(0));
    await saveContentNote(r, BOARD, { target: "quest:H-A", verdict: "OK" }, at(5));
    const q = (await getContentReview(r, BOARD)).quests[0];
    expect(q.review.verdict).toBe("OK");
    expect(q.review.notes.map((n) => [n.author, n.verdict, n.text])).toEqual([
      ["Zofia Zarząd", "OK", ""],
      ["Zofia Zarząd", "DO_POPRAWY", "Za długie"],
    ]);
  });

  it("„do poprawy” wymaga opisu, a nieznany cel jest odrzucany", async () => {
    await expect(saveContentNote(repo(), BOARD, { target: "quest:H-A", verdict: "DO_POPRAWY", text: "  " })).rejects.toThrow(UserError);
    await expect(saveContentNote(repo(), BOARD, { target: "quest:NIE-MA", verdict: "OK" })).rejects.toThrow(UserError);
  });

  it("nie zapisze uwagi do questa cudzej Komisji", async () => {
    await expect(saveContentNote(repo(), BOARD, { target: "quest:F-A", verdict: "OK" })).rejects.toThrow(ForbiddenError);
    await expect(saveContentNote(repo(), BOARD, { target: "competencies:FINANSE", verdict: "OK" })).rejects.toThrow(ForbiddenError);
  });

  it("licznik obejmuje questy i listę kompetencji Komisji", async () => {
    const r = repo();
    await saveContentNote(r, BOARD, { target: "competencies:HR", verdict: "OK" }, at(1));
    await saveContentNote(r, BOARD, { target: "quest:H-B", verdict: "DO_POPRAWY", text: "x" }, at(2));
    expect((await getContentReview(r, BOARD)).progress).toEqual({ approved: 1, toFix: 1, total: 3 });
  });

  it("lekcje: decyzje różnych osób są oddzielne i jedna „do poprawy” wygrywa", async () => {
    const r = repo();
    await saveContentNote(r, BOARD, { target: "lesson:M-1", verdict: "DO_POPRAWY", text: "Błąd w dacie" }, at(1));
    await saveContentNote(r, ADMIN, { target: "lesson:M-1", verdict: "OK" }, at(2));
    const l = (await getContentReview(r, BOARD)).modules[0].lessons[0];
    expect(l.active).toBe(false);
    expect(l.review.verdict).toBe("DO_POPRAWY");
  });

  it("superadmin widzi zbiorczo, co jest do poprawy we wszystkich Komisjach; Zarząd tego nie dostaje", async () => {
    const r = repo();
    await saveContentNote(r, BOARD, { target: "quest:H-A", verdict: "DO_POPRAWY", text: "Skrócić" }, at(1));
    const admin = await getContentReview(r, ADMIN, "FINANSE");
    expect(admin.allToFix.map((x) => [x.target, x.label, x.text])).toEqual([["quest:H-A", "HR · Pierwszy", "Skrócić"]]);
    expect((await getContentReview(r, BOARD)).allToFix).toEqual([]);
  });

  it("pytania do Komisji z arkusza widać nad questami", async () => {
    const r = repo();
    await r.append("contentNotes", { id: "1", at: at(0).toISOString(), email: ADMIN, target: "committee:HR", verdict: "PYTANIE", text: "Kto dzwoni?" });
    await r.append("contentNotes", { id: "2", at: at(0).toISOString(), email: ADMIN, target: "committee:FINANSE", verdict: "PYTANIE", text: "Ile?" });
    const v = await getContentReview(r, BOARD);
    expect(v.questions).toEqual(["Kto dzwoni?"]);
  });

  it("brak zakładki Uwagi nie blokuje strony, a pierwszy zapis ją tworzy", async () => {
    const r = repo();
    const read = r.readAll.bind(r);
    let created = false;
    r.readAll = (async (tab: never) => {
      if (tab === "contentNotes" && !created) throw new Error("Unable to parse range: 'Uwagi'");
      return read(tab);
    }) as typeof r.readAll;
    const ensure = r.ensureTabs.bind(r);
    r.ensureTabs = async (tabs) => { created = true; return ensure(tabs); };
    expect((await getContentReview(r, BOARD)).progress.approved).toBe(0);
    await saveContentNote(r, BOARD, { target: "quest:H-A", verdict: "OK" });
    expect((await getContentReview(r, BOARD)).progress.approved).toBe(1);
  });
});
