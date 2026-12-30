import { describe, expect, it, vi } from "vitest";
import { ForbiddenError } from "../src/lib/auth/authorize.ts";
import {
  aggregateCompetencies,
  classifyGap,
  confidenceGap,
  levelFromAverage,
} from "../src/lib/domain/competency.ts";
import { MemoryRepository } from "../src/lib/repo/repository.ts";
import { PROMOCJA_COMPETENCIES, PROMOCJA_QUESTS } from "../src/lib/seed/promocja.ts";
import { PROMOCJA_RUBRICS } from "../src/lib/seed/rubrics.ts";
import { UserError } from "../src/lib/services/participant.ts";
import { getDeclarations, getDevelopmentCard, getHeatmap, saveDeclarations } from "../src/lib/services/development.ts";
import { saveRatings } from "../src/lib/services/review.ts";

describe("luka pewności", () => {
  it("normalizuje pewność 1..5 i wynik 1..3 do wspólnej skali", () => {
    expect(confidenceGap(5, 1)).toBe(1); // bardzo pewny, wynik najniższy
    expect(confidenceGap(1, 3)).toBe(-1); // niepewny, wynik najwyższy
    expect(confidenceGap(3, 2)).toBe(0);
  });
  it("klasyfikuje progiem ±0.3", () => {
    expect(classifyGap(0.31)).toBe("BLIND_SPOT");
    expect(classifyGap(0.3)).toBe("CALIBRATED");
    expect(classifyGap(-0.31)).toBe("UNDERESTIMATE");
  });
  it("poziom z średniej zaokrągla do 1..3", () => {
    expect(levelFromAverage(1.4)).toBe(1);
    expect(levelFromAverage(2.5)).toBe(3);
    expect(levelFromAverage(0)).toBe(1);
  });
  it("kompetencja mierzona wieloma questami uśrednia wynik i pewność", () => {
    const m = aggregateCompetencies([
      { questId: "A", competencyIds: ["X"], average: 3, confidence: 5 },
      { questId: "B", competencyIds: ["X", "Y"], average: 1, confidence: 3 },
    ]);
    expect(m.get("X")).toMatchObject({ average: 2, avgConfidence: 4, questIds: ["A", "B"] });
    expect(m.get("Y")?.level).toBe(1);
  });
});

const REV = "rev@samorzad.ue.wroc.pl";
const REV_HR = "revhr@samorzad.ue.wroc.pl";
const ANNA = "anna@samorzad.ue.wroc.pl";
const BORYS = "borys@samorzad.ue.wroc.pl";
const CELA = "cela@samorzad.ue.wroc.pl";
const NOW = new Date("2026-12-20T10:00:00Z");

const ids = {
  [ANNA]: "aaaaaaaa-0000-4000-8000-000000000001",
  [BORYS]: "bbbbbbbb-0000-4000-8000-000000000002",
  [CELA]: "cccccccc-0000-4000-8000-000000000003",
};

function sub(email: string, confidence: string) {
  return {
    id: ids[email as keyof typeof ids],
    email,
    questId: "P-A",
    semester: "2026/27L",
    confidenceBefore: confidence,
    answer: "{}",
    status: "AWAITING_REVIEW",
    submittedAt: "2026-12-14T10:00:00Z",
  };
}

function repo() {
  return new MemoryRepository()
    .seed("config", [{ semester: "2026/27L", superadmins: "admin@samorzad.ue.wroc.pl", clauseVersion: "v1" }])
    .seed("members", [
      { email: REV, committee: "PROMOCJA", roles: "REVIEWER", active: "TRUE" },
      { email: REV_HR, committee: "HR", roles: "REVIEWER", active: "TRUE" },
      { email: ANNA, fullName: "Anna Nowak", committee: "PROMOCJA", roles: "UCZESTNIK", active: "TRUE" },
      { email: BORYS, fullName: "Borys Kowal", committee: "PROMOCJA", roles: "UCZESTNIK", active: "TRUE" },
      { email: CELA, fullName: "Cela Lis", committee: "PROMOCJA", roles: "UCZESTNIK", active: "TRUE" },
    ])
    .seed("competencies", PROMOCJA_COMPETENCIES)
    .seed("quests", PROMOCJA_QUESTS)
    .seed("rubrics", PROMOCJA_RUBRICS)
    .seed("examples", [{ questId: "P-A", description: "Przykład dobrego posta", ref: "https://example.com/p" }])
    .seed("submissions", [sub(ANNA, "5"), sub(BORYS, "2"), sub(CELA, "3")]);
}

const rate = (id: string, level: 1 | 2 | 3, comment = "") => ({
  submissionId: id,
  ratings: ["PA-1", "PA-2", "PA-3", "PA-4"].map((criterionId) => ({ criterionId, level, comment })),
});

describe("karta rozwoju", () => {
  it("bez ocen pokazuje brak wyników i oczekujące questy", async () => {
    const card = await getDevelopmentCard(repo(), ANNA);
    expect(card.quests).toHaveLength(0);
    expect(card.pendingQuests).toBe(4);
    expect(card.competencies.every((c) => c.measured === null)).toBe(true);
  });

  it("po ocenie liczy poziom, lukę i wskazuje ślepą plamkę", async () => {
    const r = repo();
    await saveRatings(r, REV, rate(ids[ANNA], 1, "Brak CTA"), NOW); // pewność 5, wynik 1
    const card = await getDevelopmentCard(r, ANNA);
    expect(card.quests).toHaveLength(1);
    expect(card.quests[0].criteria[0]).toMatchObject({ level: 1, comment: "Brak CTA" });
    expect(card.quests[0].examples).toHaveLength(1);
    const pr04 = card.competencies.find((c) => c.id === "PR-04")!;
    expect(pr04.measured).toMatchObject({ level: 1, gapKind: "BLIND_SPOT" });
    expect(card.focus.map((c) => c.id)).toContain("PR-04");
  });

  it("niedoszacowanie: niska pewność i wysoki wynik", async () => {
    const r = repo();
    await saveRatings(r, REV, rate(ids[BORYS], 3), NOW); // pewność 2, wynik 3
    const card = await getDevelopmentCard(r, BORYS);
    expect(card.competencies.find((c) => c.id === "PR-04")!.measured?.gapKind).toBe("UNDERESTIMATE");
    expect(card.strengths.map((c) => c.id)).toContain("PR-04");
  });

  it("uczestnik widzi tylko własną kartę, a reviewer nie ma karty", async () => {
    const r = repo();
    await saveRatings(r, REV, rate(ids[ANNA], 2), NOW);
    const bory = await getDevelopmentCard(r, BORYS);
    expect(JSON.stringify(bory)).not.toMatch(/Anna|aaaaaaaa/);
    await expect(getDevelopmentCard(r, REV)).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("deklaracje", () => {
  const all = (exp: "BRAK" | "PODSTAWY" | "ZAAWANSOWANY", grow = false) => async (r: MemoryRepository) => {
    const d = await getDeclarations(r, ANNA);
    return d.items.map((i) => ({ competencyId: i.competencyId, experience: exp, wantsToGrow: grow }));
  };

  it("lista obejmuje tylko kompetencje deklaratywne Komisji", async () => {
    const d = await getDeclarations(repo(), ANNA);
    expect(d.items.map((i) => i.competencyId)).toEqual(["PR-07", "PR-08", "PR-09", "PR-10", "PR-13", "PR-14", "PR-15"]);
    expect(d.done).toBe(false);
  });

  it("zapis daje punkty tylko raz, a ostatnia deklaracja wygrywa", async () => {
    const r = repo();
    expect((await saveDeclarations(r, ANNA, { items: await all("PODSTAWY")(r) }, NOW)).pointsEarned).toBe(10);
    expect((await saveDeclarations(r, ANNA, { items: await all("ZAAWANSOWANY", true)(r) }, NOW)).pointsEarned).toBe(0);
    const d = await getDeclarations(r, ANNA);
    expect(d.done).toBe(true);
    expect(d.items[0]).toMatchObject({ experience: "ZAAWANSOWANY", wantsToGrow: true });
  });

  it("cała lista idzie jednym zapisem", async () => {
    const r = repo();
    const items = await all("PODSTAWY")(r);
    const append = vi.spyOn(r, "append");
    await saveDeclarations(r, ANNA, { items }, NOW);
    expect(append.mock.calls.filter(([tab]) => tab === "declarations")).toHaveLength(1);
  });

  it("odrzuca niepełną listę i obce kompetencje", async () => {
    const r = repo();
    await expect(
      saveDeclarations(r, ANNA, { items: [{ competencyId: "PR-07", experience: "BRAK", wantsToGrow: false }] }),
    ).rejects.toBeInstanceOf(UserError);
    const items = [...(await all("BRAK")(r)), { competencyId: "PR-01", experience: "BRAK" as const, wantsToGrow: false }];
    await expect(saveDeclarations(r, ANNA, { items })).rejects.toBeInstanceOf(UserError);
    expect(await r.readAll("declarations")).toHaveLength(0);
  });

  it("reviewer nie składa deklaracji", async () => {
    await expect(getDeclarations(repo(), REV)).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("heatmapa", () => {
  it("ukrywa wartości poniżej minimalnej liczby osób", async () => {
    const r = repo();
    await saveRatings(r, REV, rate(ids[ANNA], 3), NOW);
    const h = await getHeatmap(r, REV);
    const cell = h.cells.find((c) => c.competencyId === "PR-04")!;
    expect(cell.measured).toEqual({ n: 1, level: null });
    expect(h.participants).toBe(3);
  });

  it("przy pełnej grupie pokazuje średnią zmierzoną i osobno zadeklarowaną", async () => {
    const r = repo();
    await saveRatings(r, REV, rate(ids[ANNA], 3), NOW);
    await saveRatings(r, REV, rate(ids[BORYS], 2), NOW);
    await saveRatings(r, REV, rate(ids[CELA], 1), NOW);
    for (const e of [ANNA, BORYS, CELA]) {
      const d = await getDeclarations(r, e);
      await saveDeclarations(
        r,
        e,
        { items: d.items.map((i) => ({ competencyId: i.competencyId, experience: "PODSTAWY" as const, wantsToGrow: true })) },
        NOW,
      );
    }
    const h = await getHeatmap(r, REV);
    const pr04 = h.cells.find((c) => c.competencyId === "PR-04")!;
    expect(pr04.measured).toEqual({ n: 3, level: 2 });
    expect(pr04.declared.n).toBe(0); // PR-04 jest QUEST, deklaracji nie ma
    const pr08 = h.cells.find((c) => c.competencyId === "PR-08")!;
    expect(pr08.declared).toEqual({ n: 3, level: 1, wantToGrow: 1 });
    expect(pr08.measured.n).toBe(0);
  });

  it("nie zawiera imion ani e-maili i nie przecieka między Komisjami", async () => {
    const r = repo();
    await saveRatings(r, REV, rate(ids[ANNA], 3), NOW);
    expect(JSON.stringify(await getHeatmap(r, REV))).not.toMatch(/Anna|Nowak|@samorzad/);
    await expect(getHeatmap(r, REV_HR, "PROMOCJA")).resolves.toMatchObject({ committee: "HR" });
    await expect(getHeatmap(r, ANNA)).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("superadmin ogląda wybraną Komisję", async () => {
    const h = await getHeatmap(repo(), "admin@samorzad.ue.wroc.pl", "PROMOCJA");
    expect(h.committee).toBe("PROMOCJA");
    expect(h.isSuperadmin).toBe(true);
  });
});
