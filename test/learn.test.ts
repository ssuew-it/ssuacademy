import { describe, expect, it } from "vitest";
import { ForbiddenError } from "../src/lib/auth/authorize.ts";
import { MemoryRepository } from "../src/lib/repo/repository.ts";
import { completeLesson, getLearnHome, getLesson, getModule } from "../src/lib/services/learn.ts";

const GOSC = "gosc@samorzad.ue.wroc.pl"; // brak w tabeli Członkowie
const ADMIN = "admin@samorzad.ue.wroc.pl";
const NOW = new Date("2026-12-15T10:00:00Z");

function repo() {
  return new MemoryRepository()
    .seed("config", [{ superadmins: ADMIN, semester: "2026/27L", clauseVersion: "v1" }])
    .seed("modules", [{ id: "M1", title: "Regulamin", order: "1", active: "TRUE" }])
    .seed("lessons", [
      { id: "L1", moduleId: "M1", order: "1", title: "Start", minutes: "3", active: "TRUE" },
      { id: "L2", moduleId: "M1", order: "2", title: "Dalej", minutes: "4", active: "TRUE" },
    ])
    .seed("steps", [
      { lessonId: "L1", order: "1", type: "KARTA", body: "Treść" },
      { lessonId: "L1", order: "2", type: "PRAWDA_FAŁSZ", body: "Tak?", correct: "PRAWDA" },
      { lessonId: "L2", order: "1", type: "KARTA", body: "Treść 2" },
    ]);
}

const eventsOf = async (r: MemoryRepository, email: string) =>
  (await r.readAll("events")).filter((e) => e.email === email);

describe("moduły dla każdego konta z domeny", () => {
  it("osoba spoza tabeli Członkowie widzi moduły", async () => {
    const home = await getLearnHome(repo(), GOSC, NOW);
    expect(home.modules).toHaveLength(1);
    expect(home.modules[0]).toMatchObject({ done: 0, total: 2, minutes: 7, nextTitle: "Start" });
    expect(home.isMember).toBe(false);
  });

  it("brak e-maila to ForbiddenError", async () => {
    await expect(getLearnHome(repo(), null, NOW)).rejects.toThrow(ForbiddenError);
  });
});

describe("ukończenie lekcji", () => {
  it("pierwsze ukończenie daje 15 punktów i zapisuje zdarzenie", async () => {
    const r = repo();
    const res = await completeLesson(r, GOSC, { lessonId: "L1", mistakes: 1 }, NOW);
    expect(res).toMatchObject({ pointsEarned: 15, repeat: false, moduleDone: false, nextLessonId: "L2" });
    const ev = await eventsOf(r, GOSC);
    expect(ev).toHaveLength(1);
    expect(JSON.parse(ev[0].meta)).toMatchObject({ lessonId: "L1", questions: 1, firstTry: 0 });
  });

  it("powtórka nie dopisuje zdarzenia ani punktów", async () => {
    const r = repo();
    await completeLesson(r, GOSC, { lessonId: "L1", mistakes: 0 }, NOW);
    const again = await completeLesson(r, GOSC, { lessonId: "L1", mistakes: 0 }, NOW);
    expect(again).toMatchObject({ pointsEarned: 0, repeat: true });
    expect(await eventsOf(r, GOSC)).toHaveLength(1);
  });

  it("nie da się ukończyć zablokowanej lekcji", async () => {
    await expect(completeLesson(repo(), GOSC, { lessonId: "L2", mistakes: 0 }, NOW)).rejects.toThrow(/odblokuje/);
  });

  it("ostatnia lekcja kończy moduł", async () => {
    const r = repo();
    await completeLesson(r, GOSC, { lessonId: "L1", mistakes: 0 }, NOW);
    const res = await completeLesson(r, GOSC, { lessonId: "L2", mistakes: 0 }, NOW);
    expect(res).toMatchObject({ moduleDone: true, nextLessonId: null });
    const mod = await getModule(r, GOSC, "M1", NOW);
    expect(mod.lessons.map((l) => l.lock)).toEqual(["done", "done"]);
    expect(mod.stats.points).toBe(30);
    expect(mod.stats.streak.current).toBe(1);
  });

  it("nieistniejąca lekcja to komunikat dla użytkownika", async () => {
    await expect(completeLesson(repo(), GOSC, { lessonId: "X", mistakes: 0 }, NOW)).rejects.toThrow(/Nie znaleziono/);
  });
});

describe("podgląd lekcji", () => {
  it("tylko superadmin, omija blokadę", async () => {
    await expect(getLesson(repo(), GOSC, "L2", { preview: true }, NOW)).rejects.toThrow(ForbiddenError);
    const v = await getLesson(repo(), ADMIN, "L2", { preview: true }, NOW);
    expect(v.preview).toBe(true);
  });
  it("zwykłe wejście w zablokowaną lekcję jest odrzucone", async () => {
    await expect(getLesson(repo(), GOSC, "L2", {}, NOW)).rejects.toThrow(/odblokuje/);
  });
});

describe("przygotowanie zakładek modułów", () => {
  it("tylko superadmin, powtarzalne", async () => {
    const { setupModuleTabs } = await import("../src/lib/services/learn.ts");
    const r = new MemoryRepository().seed("config", [{ superadmins: ADMIN }]);
    await expect(setupModuleTabs(r, GOSC)).rejects.toThrow(ForbiddenError);
    const first = await setupModuleTabs(r, ADMIN);
    expect(first.done).toEqual({ modules: "created", lessons: "created", steps: "created" });
    const second = await setupModuleTabs(r, ADMIN);
    expect(second.done.modules).toBe("exists");
  });
});

describe("szkice w podglądzie", () => {
  it("superadmin podgląda nieaktywną lekcję, uczestnik jej nie widzi", async () => {
    const r = new MemoryRepository()
      .seed("config", [{ superadmins: ADMIN }])
      .seed("modules", [{ id: "M", title: "Szkic", order: "1", active: "FALSE" }])
      .seed("lessons", [{ id: "L", moduleId: "M", order: "1", title: "Lekcja", minutes: "1", active: "FALSE" }])
      .seed("steps", [{ lessonId: "L", order: "1", type: "KARTA", body: "Treść" }]);
    await expect(getLesson(r, ADMIN, "L", { preview: true }, NOW)).resolves.toMatchObject({ preview: true });
    await expect(getLesson(r, GOSC, "L", {}, NOW)).rejects.toThrow(/Nie znaleziono/);
    expect((await getLearnHome(r, GOSC, NOW)).modules).toEqual([]);
  });
});
