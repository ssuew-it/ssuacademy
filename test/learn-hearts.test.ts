import { describe, expect, it } from "vitest";
import { MemoryRepository } from "../src/lib/repo/repository.ts";
import { completeLesson, getLearnHome, getLesson, getModule } from "../src/lib/services/learn.ts";

const U = "u@samorzad.ue.wroc.pl";
const ADMIN = "admin@samorzad.ue.wroc.pl";
const T = (h: number) => new Date(Date.UTC(2026, 11, 15, h, 0, 0));

function repo() {
  const lessons = [1, 2, 3, 4, 5].map((n) => ({ id: `L${n}`, moduleId: "M", order: String(n), title: `Lekcja ${n}`, minutes: "2", active: "TRUE" }));
  const steps = lessons.map((l) => ({ lessonId: l.id, order: "1", type: "KARTA", body: "Treść" }));
  return new MemoryRepository()
    .seed("config", [{ superadmins: ADMIN, semester: "s", clauseVersion: "v1" }])
    .seed("modules", [{ id: "M", title: "Moduł", order: "1", active: "TRUE" }])
    .seed("lessons", lessons)
    .seed("steps", steps);
}

describe("serduszka jako energia na nowe lekcje", () => {
  it("start z pełnym zapasem, pierwsze ukończenie zużywa jedno", async () => {
    const r = repo();
    expect((await getLearnHome(r, U, T(8))).stats.hearts.hearts).toBe(3);
    const res = await completeLesson(r, U, { lessonId: "L1", mistakes: 5 }, T(8));
    expect(res.hearts.hearts).toBe(2);
    expect(res.rest).toBeNull();
  });

  it("błędy w pytaniach nie zmieniają kosztu", async () => {
    const a = await completeLesson(repo(), U, { lessonId: "L1", mistakes: 0 }, T(8));
    const b = await completeLesson(repo(), U, { lessonId: "L1", mistakes: 50 }, T(8));
    expect(a.hearts.hearts).toBe(b.hearts.hearts);
  });

  it("po trzech lekcjach Nastukan odpoczywa i nowa lekcja jest zablokowana", async () => {
    const r = repo();
    await completeLesson(r, U, { lessonId: "L1", mistakes: 0 }, T(8));
    await completeLesson(r, U, { lessonId: "L2", mistakes: 0 }, T(8));
    const third = await completeLesson(r, U, { lessonId: "L3", mistakes: 0 }, T(8));
    expect(third.hearts.hearts).toBe(0);
    expect(third.rest).toMatch(/Serduszko wróci dziś o/);
    await expect(getLesson(r, U, "L4", {}, T(9))).rejects.toThrow(/Nastukan odpoczywa/);
    expect((await getModule(r, U, "M", T(9))).resting).toMatch(/odpoczywa/);
  });

  it("powtórka ukończonej lekcji działa bez serduszek i nic nie kosztuje", async () => {
    const r = repo();
    for (const id of ["L1", "L2", "L3"]) await completeLesson(r, U, { lessonId: id, mistakes: 0 }, T(8));
    const v = await getLesson(r, U, "L1", {}, T(9));
    expect(v.repeat).toBe(true);
    const again = await completeLesson(r, U, { lessonId: "L1", mistakes: 0 }, T(9));
    expect(again.pointsEarned).toBe(0);
    expect(again.hearts.hearts).toBe(0);
  });

  it("serduszko wraca po 8 godzinach", async () => {
    const r = repo();
    for (const id of ["L1", "L2", "L3"]) await completeLesson(r, U, { lessonId: id, mistakes: 0 }, T(8));
    const v = await getLesson(r, U, "L4", {}, T(16));
    expect(v.stats.hearts.hearts).toBe(1);
  });

  it("podgląd superadmina omija serduszka", async () => {
    const r = repo();
    for (const id of ["L1", "L2", "L3"]) await completeLesson(r, ADMIN, { lessonId: id, mistakes: 0 }, T(8));
    await expect(getLesson(r, ADMIN, "L4", { preview: true }, T(9))).resolves.toMatchObject({ preview: true });
  });
});
