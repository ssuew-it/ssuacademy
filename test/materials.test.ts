import { describe, expect, it } from "vitest";
import { driveFileId, materialSlot, toMaterial } from "../src/lib/domain/materials.ts";
import { inspectHeader } from "../src/lib/repo/headers.ts";
import { headersOf } from "../src/lib/repo/schema.ts";
import { MemoryRepository } from "../src/lib/repo/repository.ts";
import { ForbiddenError } from "../src/lib/auth/authorize.ts";
import { findMaterialFile } from "../src/lib/services/materials.ts";
import { getContentReview } from "../src/lib/services/content-review.ts";
import { getQuest } from "../src/lib/services/participant.ts";

const FILE = "1AbCdEfGhIjKlMnOpQrStUvWxYz012345";
const DRIVE = `https://drive.google.com/file/d/${FILE}/view?usp=sharing`;

describe("toMaterial", () => {
  const src = "/api/material/quest/P-A";
  it("puste pole to brak materiału", () => {
    expect(toMaterial("", "", src)).toBeNull();
    expect(toMaterial(undefined, undefined, src)).toBeNull();
    expect(materialSlot("  ", "", src)).toEqual({ state: "empty" });
  });
  it("zdjęcie z Dysku idzie przez aplikację, bez adresu pliku", () => {
    const m = toMaterial(DRIVE, "Plakat", src);
    expect(m).toMatchObject({ kind: "image", alt: "Plakat" });
    expect(JSON.stringify(m)).not.toContain(FILE);
    expect(driveFileId(`https://drive.google.com/open?id=${FILE}`)).toBe(FILE);
  });
  it("rozpoznaje filmy z YouTube w każdej postaci linku", () => {
    for (const u of ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3s", "https://youtu.be/dQw4w9WgXcQ?si=x", "https://m.youtube.com/watch?v=dQw4w9WgXcQ"]) {
      expect(toMaterial(u, "Film", src)).toEqual({ kind: "video", id: "dQw4w9WgXcQ", vertical: false, title: "Film" });
    }
    expect(toMaterial("https://youtube.com/shorts/dQw4w9WgXcQ", "", src)).toMatchObject({ kind: "video", vertical: true });
  });
  it("inny adres to zwykły link, a zepsuty wpis nie trafia do uczestnika", () => {
    expect(toMaterial("https://example.com/a", "Raport", src)).toEqual({ kind: "link", href: "https://example.com/a", label: "Raport" });
    for (const bad of ["plakat.jpg", "javascript:alert(1)", "http://example.com/a", "https://youtube.com.evil.pl:x/", "//evil.pl/x.png"]) {
      expect(toMaterial(bad, "", src)).toBeNull();
      expect(materialSlot(bad, "", src)).toMatchObject({ state: "invalid" });
    }
    expect(toMaterial("https://youtube.com.evil.pl/watch?v=dQw4w9WgXcQ", "", src)).toMatchObject({ kind: "link" });
  });
  it("zdjęcie bez opisu działa, ale strona sprawdzania o nim przypomina", () => {
    expect(materialSlot(DRIVE, "", src)).toMatchObject({ state: "ok", needsDescription: true });
  });
});

describe("kolumny materiału są opcjonalne", () => {
  it("stary arkusz bez nich działa bez ostrzeżeń", () => {
    const old = headersOf("quests").filter((h) => !["materiał", "opis_materiału"].includes(h));
    const r = inspectHeader("quests", old);
    expect(r.missing).toEqual([]);
    expect(r.repaired).toEqual([]);
    expect(r.indexByKey.material).toBeUndefined();
    expect(inspectHeader("quests", headersOf("quests")).indexByKey.material).toBe(headersOf("quests").indexOf("materiał"));
  });
  it("nadpisany wymagany nagłówek nadal rozpoznajemy po pozycji", () => {
    const old = headersOf("quests").slice(0, -2).map((h) => (h === "id" ? "x" : h));
    expect(inspectHeader("quests", old).repaired).toHaveLength(1);
  });
});

function repo() {
  return new MemoryRepository()
    .seed("config", [{ semester: "S", superadmins: "admin@x.pl", clauseVersion: "v1" }])
    .seed("members", [
      { email: "u@x.pl", committee: "PROMOCJA", roles: "UCZESTNIK", active: "TRUE" },
      { email: "hr@x.pl", committee: "HR", roles: "UCZESTNIK", active: "TRUE" },
      { email: "r@x.pl", committee: "PROMOCJA", roles: "REVIEWER", active: "TRUE" },
    ])
    .seed("quests", [{ id: "P-A", committee: "PROMOCJA", order: "1", title: "Post", prompt: "?", answerType: "TEKST", active: "TRUE", material: DRIVE, materialAlt: "Plakat" }])
    .seed("scenarios", [{ id: "S1", questId: "P-A", project: "X", message: "hej", active: "TRUE", material: DRIVE }])
    .seed("events", [{ email: "u@x.pl", type: "CONSENT", points: "0", at: "2026-12-27T10:00:00Z", meta: JSON.stringify({ clause: "v1" }) }]);
}

describe("dostęp do pliku", () => {
  it("widzi go uczestnik i oceniający tej Komisji oraz superadmin, nikt inny", async () => {
    const r = repo();
    for (const e of ["u@x.pl", "r@x.pl", "admin@x.pl"]) expect(await findMaterialFile(r, e, "quest", "P-A")).toBe(FILE);
    for (const e of ["hr@x.pl", "obcy@x.pl", null]) await expect(findMaterialFile(r, e, "quest", "P-A")).rejects.toThrow(ForbiddenError);
  });
  it("wariant widzi dopiero osoba, która go wylosowała", async () => {
    const r = repo();
    await expect(findMaterialFile(r, "u@x.pl", "scenario", "S1")).rejects.toThrow(ForbiddenError);
    await r.append("events", { email: "u@x.pl", type: "SCENARIO", points: "0", at: "2026-12-28T10:00:00Z", meta: JSON.stringify({ questId: "P-A", scenarioId: "S1", semester: "S" }) });
    expect(await findMaterialFile(r, "u@x.pl", "scenario", "S1")).toBe(FILE);
  });
  it("nieistniejąca pozycja i pozycja bez pliku dają null", async () => {
    const r = repo();
    expect(await findMaterialFile(r, "admin@x.pl", "quest", "NIE")).toBeNull();
    r.seed("quests", [{ id: "P-A", committee: "PROMOCJA", active: "TRUE" }]);
    expect(await findMaterialFile(r, "u@x.pl", "quest", "P-A")).toBeNull();
  });
});

describe("zdjęcie w lekcji", () => {
  const lessons = (active: string) =>
    repo()
      .seed("modules", [{ id: "M", title: "Moduł", active: "TRUE" }])
      .seed("lessons", [{ id: "L", moduleId: "M", title: "Lekcja", active }])
      .seed("steps", [{ lessonId: "L", order: "2", type: "PRAWDA_FAŁSZ", body: "?", correct: "PRAWDA", material: DRIVE }]);
  it("widzi je każda zalogowana osoba, bo nauka jest dla całego Samorządu", async () => {
    for (const e of ["u@x.pl", "admin@x.pl", "spoza-komisji@x.pl"]) expect(await findMaterialFile(lessons("TRUE"), e, "step", "L:2")).toBe(FILE);
    await expect(findMaterialFile(lessons("TRUE"), null, "step", "L:2")).rejects.toThrow(ForbiddenError);
  });
  it("osoba oddelegowana do oceniania uczy się jak wszyscy, bez wglądu w szkice", async () => {
    const as = (active: string) => lessons(active).seed("members", [{ email: "z@x.pl", committee: "PROMOCJA", roles: "UCZESTNIK, ZASTEPCA_REVIEWERA", active: "TRUE" }]);
    expect(await findMaterialFile(as("TRUE"), "z@x.pl", "step", "L:2")).toBe(FILE);
    expect(await findMaterialFile(as("FALSE"), "z@x.pl", "step", "L:2")).toBeNull();
  });
  it("w szkicu lekcji widzą je tylko osoby sprawdzające treści", async () => {
    expect(await findMaterialFile(lessons("FALSE"), "r@x.pl", "step", "L:2")).toBe(FILE);
    expect(await findMaterialFile(lessons("FALSE"), "u@x.pl", "step", "L:2")).toBeNull();
  });
  it("nieistniejący krok daje null", async () => {
    expect(await findMaterialFile(lessons("TRUE"), "u@x.pl", "step", "L:9")).toBeNull();
  });
});

describe("widoki", () => {
  it("uczestnik dostaje materiał zadania i wylosowanego wariantu", async () => {
    const q = await getQuest(repo(), "u@x.pl", "P-A");
    expect(q.material).toMatchObject({ kind: "image", alt: "Plakat" });
    expect(JSON.stringify(q)).not.toContain(FILE);
  });
  it("Zarząd widzi puste miejsce na materiał", async () => {
    const r = repo();
    r.seed("quests", [{ id: "P-A", committee: "PROMOCJA", active: "TRUE" }]);
    expect((await getContentReview(r, "r@x.pl")).quests[0].material).toEqual({ state: "empty" });
  });
});
