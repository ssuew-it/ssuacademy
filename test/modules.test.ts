import { describe, expect, it } from "vitest";
import { buildCatalog, firstTryCount, lessonLocks } from "../src/lib/domain/modules.ts";
import { emptyRow } from "../src/lib/repo/repository.ts";

const mod = (o: Record<string, string> = {}) => ({ ...emptyRow("modules"), id: "M1", title: "Regulamin", order: "1", active: "TRUE", ...o });
const les = (o: Record<string, string> = {}) => ({ ...emptyRow("lessons"), id: "L1", moduleId: "M1", order: "1", title: "Start", minutes: "3", active: "TRUE", ...o });
const step = (o: Record<string, string> = {}) => ({ ...emptyRow("steps"), lessonId: "L1", order: "1", type: "KARTA", body: "Treść", ...o });

describe("buildCatalog", () => {
  it("składa poprawny moduł z lekcją i krokami w kolejności", () => {
    const c = buildCatalog(
      [mod()],
      [les()],
      [
        step({ order: "2", type: "WYBÓR", body: "Pytanie?", options: "a|b|c", correct: "2" }),
        step({ order: "1" }),
        step({ order: "3", type: "PRAWDA_FAŁSZ", body: "Tak?", correct: "fałsz" }),
      ],
    );
    expect(c.issues.filter((i) => i.level === "error")).toEqual([]);
    const lesson = c.modules[0].lessons[0];
    expect(lesson.steps.map((s) => s.kind)).toEqual(["card", "choice", "truefalse"]);
    expect(lesson.questions).toBe(2);
    expect(lesson.steps[1]).toMatchObject({ correct: 1, options: ["a", "b", "c"] });
    expect(lesson.steps[2]).toMatchObject({ correct: false });
  });

  it("ukrywa lekcję z błędem i zgłasza go", () => {
    const c = buildCatalog([mod()], [les()], [step({ type: "WYBÓR", body: "?", options: "a|b", correct: "5" })]);
    expect(c.modules).toEqual([]);
    expect(c.issues.some((i) => i.level === "error" && i.message.includes("numerem opcji"))).toBe(true);
  });

  it("zgłasza nieznany typ, lekcję bez kroków i nieznany moduł", () => {
    const c = buildCatalog([mod()], [les(), les({ id: "L2", moduleId: "NOPE" }), les({ id: "L3" })], [step({ type: "UKŁADANKA" })]);
    const msgs = c.issues.map((i) => i.message).join(" | ");
    expect(msgs).toContain('nieznany typ "UKŁADANKA"');
    expect(msgs).toContain("nieznany lub nieaktywny moduł");
    expect(msgs).toContain("nie ma kroków");
  });

  it("scenariusz wymaga komentarza przy każdej opcji, klucz jest opcjonalny", () => {
    const bad = buildCatalog([mod()], [les()], [step({ type: "SCENARIUSZ", body: "Co zrobisz?", options: "a::x|b" })]);
    expect(bad.modules).toEqual([]);
    const ok = buildCatalog([mod()], [les()], [step({ type: "SCENARIUSZ", body: "Co zrobisz?", options: "a::x|b::y" })]);
    const s = ok.modules[0].lessons[0].steps[0];
    expect(s).toMatchObject({ kind: "scenario", correct: null });
    expect(ok.modules[0].lessons[0].questions).toBe(0);
  });

  it("pomija nieaktywne i zgłasza zdublowane id", () => {
    const c = buildCatalog([mod(), mod({ id: "M2", active: "FALSE" })], [les(), les()], [step()]);
    expect(c.modules.map((m) => m.id)).toEqual(["M1"]);
    expect(c.issues.some((i) => i.message === "zdublowane id")).toBe(true);
  });
});

describe("lessonLocks", () => {
  it("otwiera pierwszą nieukończoną, resztę blokuje", () => {
    const m = lessonLocks(["a", "b", "c"], new Set(["a"]));
    expect([...m.values()]).toEqual(["done", "open", "locked"]);
  });
  it("wszystkie ukończone", () => {
    expect([...lessonLocks(["a"], new Set(["a"])).values()]).toEqual(["done"]);
  });
});

describe("firstTryCount", () => {
  it("nie schodzi poniżej zera", () => {
    expect(firstTryCount(4, 1)).toBe(3);
    expect(firstTryCount(2, 9)).toBe(0);
  });
});

describe("szkice (includeInactive)", () => {
  it("domyślnie nieaktywne są pomijane, a z includeInactive widoczne z flagą", () => {
    const rows = [mod({ active: "FALSE" })];
    expect(buildCatalog(rows, [les()], [step()]).modules).toEqual([]);
    const c = buildCatalog(rows, [les({ active: "FALSE" })], [step()], { includeInactive: true });
    expect(c.modules[0].active).toBe(false);
    expect(c.modules[0].lessons[0].active).toBe(false);
  });
});
