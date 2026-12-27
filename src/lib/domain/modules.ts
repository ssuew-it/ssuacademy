import type { Row } from "../repo/schema.ts";
import { parseCodeTests, splitCode, type CodeTest } from "./code-runner.ts";

// Silnik modułów: czysta logika treści. Moduły, lekcje i kroki to dane z arkusza,
// a typ kroku to wpis w rejestrze STEP_TYPES (nowy typ nie rusza reszty silnika).

export type Step =
  | { kind: "card"; title: string; body: string }
  | { kind: "choice"; title: string; body: string; options: string[]; correct: number; explanation: string }
  | { kind: "truefalse"; title: string; body: string; correct: boolean; explanation: string }
  | {
      kind: "scenario";
      title: string;
      body: string;
      options: { text: string; feedback: string }[];
      /** Indeks najlepszej opcji albo null, gdy każda jest akceptowalna. */
      correct: number | null;
      explanation: string;
    }
  | { kind: "code"; title: string; body: string; starter: string; solution: string; tests: CodeTest[]; explanation: string };

export interface Lesson {
  id: string;
  moduleId: string;
  order: number;
  title: string;
  minutes: number;
  steps: Step[];
  /** false: szkic widoczny tylko w podglądzie superadmina. */
  active: boolean;
  /** Liczba kroków z oceną (WYBÓR, PRAWDA_FAŁSZ, SCENARIUSZ z kluczem, KOD). */
  questions: number;
}

export interface ModuleDef {
  id: string;
  title: string;
  description: string;
  order: number;
  /** false: szkic widoczny tylko w podglądzie superadmina. */
  active: boolean;
  lessons: Lesson[];
}

export interface Issue {
  level: "error" | "warning";
  where: string;
  message: string;
}

export interface Catalog {
  modules: ModuleDef[];
  issues: Issue[];
}

const isTrue = (v: string) => ["true", "tak", "1", "yes"].includes(v.trim().toLowerCase());
const num = (v: string, fallback = 0) => (Number.isFinite(Number(v)) && v.trim() !== "" ? Number(v) : fallback);
const splitOptions = (v: string) => v.split("|").map((o) => o.trim()).filter(Boolean);

type ParseResult = { step: Step } | { errors: string[] };

function ref(row: Row<"steps">) {
  return `Kroki ${row.lessonId}#${row.order || "?"}`;
}

export const STEP_TYPES: Record<string, (row: Row<"steps">) => ParseResult> = {
  KARTA(row) {
    if (!row.body.trim()) return { errors: ["karta bez treści"] };
    return { step: { kind: "card", title: row.title.trim(), body: row.body.trim() } };
  },
  WYBÓR(row) {
    const options = splitOptions(row.options);
    const errors: string[] = [];
    if (!row.body.trim()) errors.push("pytanie bez treści");
    if (options.length < 2) errors.push("potrzeba co najmniej 2 opcji");
    const correct = Number(row.correct);
    if (!Number.isInteger(correct) || correct < 1 || correct > options.length) {
      errors.push("`poprawna` musi być numerem opcji od 1");
    }
    if (errors.length) return { errors };
    return {
      step: {
        kind: "choice",
        title: row.title.trim(),
        body: row.body.trim(),
        options,
        correct: correct - 1,
        explanation: row.explanation.trim(),
      },
    };
  },
  PRAWDA_FAŁSZ(row) {
    const errors: string[] = [];
    if (!row.body.trim()) errors.push("twierdzenie bez treści");
    const c = row.correct.trim().toUpperCase().replace("FALSZ", "FAŁSZ");
    if (c !== "PRAWDA" && c !== "FAŁSZ") errors.push("`poprawna` musi być PRAWDA albo FAŁSZ");
    if (errors.length) return { errors };
    return {
      step: {
        kind: "truefalse",
        title: row.title.trim(),
        body: row.body.trim(),
        correct: c === "PRAWDA",
        explanation: row.explanation.trim(),
      },
    };
  },
  SCENARIUSZ(row) {
    const errors: string[] = [];
    if (!row.body.trim()) errors.push("scenariusz bez treści");
    const raw = splitOptions(row.options);
    if (raw.length < 2) errors.push("potrzeba co najmniej 2 opcji");
    const options = raw.map((o) => {
      const [text, ...rest] = o.split("::");
      return { text: (text ?? "").trim(), feedback: rest.join("::").trim() };
    });
    if (options.some((o) => !o.text)) errors.push("opcja bez tekstu");
    if (options.some((o) => !o.feedback)) errors.push("każda opcja potrzebuje komentarza po `::`");
    let correct: number | null = null;
    if (row.correct.trim() !== "") {
      const c = Number(row.correct);
      if (!Number.isInteger(c) || c < 1 || c > options.length) errors.push("`poprawna` poza zakresem opcji");
      else correct = c - 1;
    }
    if (errors.length) return { errors };
    return {
      step: {
        kind: "scenario",
        title: row.title.trim(),
        body: row.body.trim(),
        options,
        correct,
        explanation: row.explanation.trim(),
      },
    };
  },
  KOD(row) {
    const errors: string[] = [];
    if (!row.body.trim()) errors.push("zadanie bez treści");
    const { starter, solution } = splitCode(row.options);
    if (!solution) errors.push("`opcje` to kod startowy, linia === i przykładowe rozwiązanie");
    const parsed = parseCodeTests(row.correct);
    errors.push(...parsed.errors);
    if (errors.length) return { errors };
    return {
      step: {
        kind: "code",
        title: row.title.trim(),
        body: row.body.trim(),
        starter,
        solution,
        tests: parsed.tests,
        explanation: row.explanation.trim(),
      },
    };
  },
};

export function isQuestion(step: Step): boolean {
  return step.kind === "code" || step.kind === "choice" || step.kind === "truefalse" || (step.kind === "scenario" && step.correct !== null);
}

/**
 * Składa katalog z surowych wierszy. Lekcja z błędem trafia do `issues` i nie
 * wchodzi do katalogu, więc uczestnik nigdy nie zobaczy zepsutej treści.
 */
export function buildCatalog(
  moduleRows: Row<"modules">[],
  lessonRows: Row<"lessons">[],
  stepRows: Row<"steps">[],
  opts: { includeInactive?: boolean } = {},
): Catalog {
  const all = !!opts.includeInactive;
  const issues: Issue[] = [];
  const err = (where: string, message: string) => issues.push({ level: "error", where, message });
  const warn = (where: string, message: string) => issues.push({ level: "warning", where, message });

  const modules = new Map<string, ModuleDef>();
  for (const m of moduleRows) {
    const where = `Moduły ${m.id || "(bez id)"}`;
    if (!m.id.trim()) {
      err(where, "brak id");
      continue;
    }
    if (modules.has(m.id)) {
      err(where, "zdublowane id");
      continue;
    }
    if (!m.title.trim()) {
      err(where, "brak tytułu");
      continue;
    }
    const active = isTrue(m.active);
    if (!active && !all) continue;
    modules.set(m.id, { id: m.id, title: m.title.trim(), description: m.description.trim(), order: num(m.order, 999), active, lessons: [] });
  }

  const stepsByLesson = new Map<string, Row<"steps">[]>();
  for (const s of stepRows) {
    const list = stepsByLesson.get(s.lessonId) ?? [];
    list.push(s);
    stepsByLesson.set(s.lessonId, list);
  }
  const lessonIds = new Set(lessonRows.map((l) => l.id));
  for (const lessonId of stepsByLesson.keys()) {
    if (!lessonIds.has(lessonId)) warn(`Kroki ${lessonId}`, "kroki wskazują nieistniejącą lekcję");
  }

  const seen = new Set<string>();
  for (const l of lessonRows) {
    const where = `Lekcje ${l.id || "(bez id)"}`;
    if (!l.id.trim()) {
      err(where, "brak id");
      continue;
    }
    if (seen.has(l.id)) {
      err(where, "zdublowane id");
      continue;
    }
    seen.add(l.id);
    const lessonActive = isTrue(l.active);
    if (!lessonActive && !all) continue;
    const mod = modules.get(l.moduleId);
    if (!mod) {
      err(where, `nieznany lub nieaktywny moduł "${l.moduleId}"`);
      continue;
    }
    if (!l.title.trim()) {
      err(where, "brak tytułu");
      continue;
    }

    const rows = [...(stepsByLesson.get(l.id) ?? [])].sort((a, b) => num(a.order) - num(b.order));
    if (rows.length === 0) {
      err(where, "lekcja nie ma kroków");
      continue;
    }
    const steps: Step[] = [];
    let broken = false;
    for (const row of rows) {
      const parser = STEP_TYPES[row.type.trim().toUpperCase()];
      if (!parser) {
        err(ref(row), `nieznany typ "${row.type}"`);
        broken = true;
        continue;
      }
      const res = parser(row);
      if ("errors" in res) {
        for (const e of res.errors) err(ref(row), e);
        broken = true;
      } else steps.push(res.step);
    }
    if (broken) continue;
    const lesson: Lesson = {
      id: l.id,
      moduleId: l.moduleId,
      order: num(l.order, 999),
      title: l.title.trim(),
      minutes: num(l.minutes),
      steps,
      active: lessonActive,
      questions: steps.filter(isQuestion).length,
    };
    if (!steps.some(isQuestion)) warn(where, "lekcja nie ma żadnego pytania");
    mod.lessons.push(lesson);
  }

  const list = [...modules.values()].sort((a, b) => a.order - b.order);
  for (const m of list) {
    m.lessons.sort((a, b) => a.order - b.order);
    if (m.lessons.length === 0) warn(`Moduły ${m.id}`, "moduł nie ma żadnej poprawnej lekcji (ukryty)");
  }
  return { modules: list.filter((m) => m.lessons.length > 0), issues };
}

export type LessonLock = "done" | "open" | "locked";

/** Po kolei: pierwsza nieukończona lekcja jest otwarta, dalsze zablokowane. */
export function lessonLocks(orderedLessonIds: string[], done: Set<string>): Map<string, LessonLock> {
  const out = new Map<string, LessonLock>();
  let openAssigned = false;
  for (const id of orderedLessonIds) {
    if (done.has(id)) out.set(id, "done");
    else if (!openAssigned) {
      openAssigned = true;
      out.set(id, "open");
    } else out.set(id, "locked");
  }
  return out;
}

/** Ile pytań zaliczono za pierwszym razem, na podstawie liczby błędów. */
export function firstTryCount(questions: number, mistakes: number): number {
  return Math.max(0, questions - Math.max(0, mistakes));
}
