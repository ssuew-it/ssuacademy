import type { Row } from "../repo/schema.ts";
import { parseNumber } from "./step-answers.ts";
import { parseCodeTests, parsePageRules, splitCode, splitWorkshop, type CodeBlock, type CodeTest, type PageRule } from "./code-runner.ts";
import { materialSrc, toMaterial, type Material } from "./materials.ts";
import { parsePosting, type Account, type Entry } from "./posting.ts";

// Silnik modułów: czysta logika treści. Moduły, lekcje i kroki to dane z arkusza,
// a typ kroku to wpis w rejestrze STEP_TYPES (nowy typ nie rusza reszty silnika).

export interface FormField {
  label: string;
  /** Puste: pole do wpisania. */
  options: string[];
  expected: string;
}

type StepBody =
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
  | { kind: "code"; title: string; body: string; starter: string; solution: string; tests: CodeTest[]; explanation: string }
  | { kind: "multi"; title: string; body: string; options: string[]; correct: number[]; explanation: string }
  /** `items` w dobrej kolejności. Ekran pokazuje je potasowane (shuffledIndexes). */
  | { kind: "order"; title: string; body: string; items: string[]; explanation: string }
  | { kind: "match"; title: string; body: string; items: { text: string; target: number }[]; targets: string[]; explanation: string }
  /** Luki to `___` w treści, `correct` to indeksy wyrazów z `bank`. */
  | { kind: "gaps"; title: string; body: string; bank: string[]; correct: number[]; explanation: string }
  | { kind: "number"; title: string; body: string; unit: string; correct: number; tolerance: number; explanation: string }
  | { kind: "input"; title: string; body: string; accepted: string[]; explanation: string }
  /** Dokument albo kod, w którym zaznacza się błędne linijki. */
  | { kind: "spot"; title: string; body: string; lines: string[]; correct: number[]; explanation: string }
  /** Własna odpowiedź bez oceny: wzór i lista kontrolna do samodzielnego porównania. */
  | { kind: "open"; title: string; body: string; checklist: string[]; sample: string; explanation: string }
  /** Skrypt: uczestnik uruchamia kod i widzi, co wypisał. Pusty `output`: wystarczy cokolwiek wypisać. */
  | { kind: "script"; title: string; body: string; starter: string; solution: string; blocks: CodeBlock[]; output: string[]; explanation: string }
  /** Strona WWW z podglądem na żywo i listą wymagań. */
  | { kind: "page"; title: string; body: string; starter: string; solution: string; blocks: CodeBlock[]; rules: PageRule[]; explanation: string }
  /** Dekret w prostym programie księgowym. */
  | { kind: "posting"; title: string; body: string; accounts: Account[]; correct: Entry[]; explanation: string }
  /** Formularz z programu, wypełniany na podstawie dokumentu. */
  | { kind: "form"; title: string; body: string; fields: FormField[]; explanation: string };

/** `material`: zdjęcie, film albo link przy kroku. */
export type Step = StepBody & { material?: Material };

export interface Lesson {
  id: string;
  moduleId: string;
  order: number;
  title: string;
  minutes: number;
  steps: Step[];
  /** false: szkic widoczny tylko w podglądzie superadmina. */
  active: boolean;
  /** Liczba kroków z oceną: wszystko poza KARTĄ, TEKSTEM i SCENARIUSZEM bez klucza. */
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

export const isTrue = (v: string) => ["true", "tak", "1", "yes"].includes(v.trim().toLowerCase());
const num = (v: string, fallback = 0) => (Number.isFinite(Number(v)) && v.trim() !== "" ? Number(v) : fallback);
const splitOptions = (v: string) => v.split("|").map((o) => o.trim()).filter(Boolean);

/** Opcje po jednej w linii (kod, dokument, dłuższe zdania) albo rozdzielone `|`. Wcięcia zostają. */
const splitLines = (v: string) => (/\n/.test(v.trim()) ? v.replace(/\r\n/g, "\n").split("\n").map((l) => l.trimEnd()).filter((l) => l.trim()) : splitOptions(v));

/** Lista numerów od 1 jako indeksy od 0; null, gdy coś jest poza zakresem. */
function parseNumbers(raw: string, max: number): number[] | null {
  const parts = raw.split(",").map((p) => p.trim()).filter(Boolean).map(Number);
  return parts.length && parts.every((n) => Number.isInteger(n) && n >= 1 && n <= max) ? parts.map((n) => n - 1) : null;
}

const unique = (list: number[]) => new Set(list).size === list.length;
const texts = (row: Row<"steps">) => ({ title: row.title.trim(), body: row.body.trim(), explanation: row.explanation.trim() });

/** Id kroku w adresie zdjęcia: kroki nie mają własnego id w arkuszu. */
export const stepMaterialId = (row: Pick<Row<"steps">, "lessonId" | "order">) => `${row.lessonId}:${row.order.trim()}`;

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
  WIELE(row) {
    const options = splitLines(row.options);
    const correct = parseNumbers(row.correct, options.length);
    const errors: string[] = [];
    if (!row.body.trim()) errors.push("pytanie bez treści");
    if (options.length < 2) errors.push("potrzeba co najmniej 2 opcji");
    if (!correct || !unique(correct)) errors.push("`poprawna` to numery opcji po przecinku, np. 1,3");
    if (errors.length || !correct) return { errors };
    return { step: { kind: "multi", ...texts(row), options, correct: correct.sort((a, b) => a - b) } };
  },
  KOLEJNOŚĆ(row) {
    const items = splitLines(row.options);
    const errors: string[] = [];
    if (!row.body.trim()) errors.push("zadanie bez treści");
    if (new Set(items).size < 3) errors.push("`opcje` to co najmniej 3 różne elementy w dobrej kolejności");
    if (errors.length) return { errors };
    return { step: { kind: "order", ...texts(row), items } };
  },
  DOPASUJ(row) {
    const pairs = splitLines(row.options).map((o) => {
      const [text, ...rest] = o.split("::");
      return { text: text.trim(), target: rest.join("::").trim() };
    });
    const targets = [...new Set(pairs.map((p) => p.target))];
    const errors: string[] = [];
    if (!row.body.trim()) errors.push("zadanie bez treści");
    if (pairs.length < 2 || pairs.some((p) => !p.text || !p.target)) errors.push("`opcje` to pary `element::kategoria`, co najmniej 2");
    else if (targets.length < 2) errors.push("potrzeba co najmniej 2 różnych kategorii");
    if (errors.length) return { errors };
    return { step: { kind: "match", ...texts(row), targets, items: pairs.map((p) => ({ text: p.text, target: targets.indexOf(p.target) })) } };
  },
  LUKI(row) {
    const bank = splitLines(row.options).map((o) => o.trim());
    const correct = parseNumbers(row.correct, bank.length);
    const gaps = row.body.split("___").length - 1;
    const errors: string[] = [];
    if (!gaps) errors.push("w treści nie ma luki `___`");
    if (bank.length < 2) errors.push("potrzeba co najmniej 2 wyrazów do wyboru");
    if (!correct || !unique(correct) || correct.length !== gaps) errors.push("`poprawna` to numery wyrazów dla kolejnych luk, np. 2,1");
    if (errors.length || !correct) return { errors };
    return { step: { kind: "gaps", ...texts(row), bank, correct } };
  },
  LICZBA(row) {
    const [value, tolerance = "0"] = row.correct.split("±");
    const correct = parseNumber(value);
    const margin = parseNumber(tolerance);
    const errors: string[] = [];
    if (!row.body.trim()) errors.push("zadanie bez treści");
    if (correct === null || margin === null) errors.push("`poprawna` musi być liczbą, np. 1230,50 albo 33,3 ± 0,1");
    if (errors.length || correct === null || margin === null) return { errors };
    return { step: { kind: "number", ...texts(row), unit: row.options.trim(), correct, tolerance: margin } };
  },
  WPISZ(row) {
    const accepted = splitOptions(row.correct);
    const errors: string[] = [];
    if (!row.body.trim()) errors.push("pytanie bez treści");
    if (!accepted.length) errors.push("`poprawna` to przyjmowane odpowiedzi rozdzielone |");
    if (errors.length) return { errors };
    return { step: { kind: "input", ...texts(row), accepted } };
  },
  ZNAJDŹ(row) {
    const lines = splitLines(row.options);
    const correct = parseNumbers(row.correct, lines.length);
    const errors: string[] = [];
    if (!row.body.trim()) errors.push("zadanie bez treści");
    if (lines.length < 3) errors.push("`opcje` to dokument, co najmniej 3 linie");
    if (!correct || !unique(correct)) errors.push("`poprawna` to numery błędnych linii (bez pustych), np. 2,4");
    if (errors.length || !correct) return { errors };
    return { step: { kind: "spot", ...texts(row), lines, correct: correct.sort((a, b) => a - b) } };
  },
  TEKST(row) {
    const errors: string[] = [];
    if (!row.body.trim()) errors.push("zadanie bez treści");
    if (!row.correct.trim()) errors.push("`poprawna` to przykładowa odpowiedź");
    if (errors.length) return { errors };
    return { step: { kind: "open", ...texts(row), checklist: splitLines(row.options), sample: row.correct.trim() } };
  },
  SKRYPT(row) {
    const errors: string[] = [];
    if (!row.body.trim()) errors.push("zadanie bez treści");
    const code = splitWorkshop(row.options);
    if (!code.solution) errors.push("`opcje` to kod startowy, linia ===, przykładowe rozwiązanie i ewentualnie druga linia === z klockami");
    if (errors.length) return { errors };
    const output = row.correct.split(/\r?\n/).map((l) => l.trimEnd()).filter((l) => l.trim());
    return { step: { kind: "script", ...texts(row), ...code, output } };
  },
  STRONA(row) {
    const errors: string[] = [];
    if (!row.body.trim()) errors.push("zadanie bez treści");
    const code = splitWorkshop(row.options);
    if (!code.solution) errors.push("`opcje` to kod startowy, linia ===, przykładowe rozwiązanie i ewentualnie druga linia === z klockami");
    const parsed = parsePageRules(row.correct);
    errors.push(...parsed.errors);
    if (errors.length) return { errors };
    return { step: { kind: "page", ...texts(row), ...code, rules: parsed.rules } };
  },
  KSIĘGOWANIE(row) {
    const { accounts, correct, errors } = parsePosting(splitLines(row.options), row.correct);
    if (!row.body.trim()) errors.push("zadanie bez treści");
    if (errors.length) return { errors };
    return { step: { kind: "posting", ...texts(row), accounts, correct } };
  },
  FORMULARZ(row) {
    const errors: string[] = [];
    if (!row.body.trim()) errors.push("zadanie bez treści");
    const fields = row.options.split(/\r?\n/).filter((l) => l.trim()).map((line): FormField => {
      const [label, ...rest] = line.split("::");
      const value = rest.join("::").trim();
      if (!value.includes("|")) return { label: label.trim(), options: [], expected: value };
      const options = splitOptions(value);
      const marked = options.filter((o) => o.startsWith("*"));
      if (marked.length !== 1) errors.push(`pole "${label.trim()}": oznacz gwiazdką * jedną dobrą odpowiedź`);
      return { label: label.trim(), options: options.map((o) => o.replace(/^\*/, "").trim()), expected: (marked[0] ?? "").slice(1).trim() };
    });
    if (fields.length < 2) errors.push("potrzeba co najmniej 2 pola, każde w osobnej linii");
    if (fields.some((f) => !f.label || (!f.expected && !f.options.length))) errors.push("każde pole ma postać `nazwa::poprawna wartość`");
    if (errors.length) return { errors };
    return { step: { kind: "form", ...texts(row), fields } };
  },
};

export function isQuestion(step: Step): boolean {
  return step.kind !== "card" && step.kind !== "open" && (step.kind !== "scenario" || step.correct !== null);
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
      } else {
        const material = toMaterial(row.material, row.materialAlt, materialSrc("step", stepMaterialId(row)));
        if (material && !row.materialAlt?.trim()) warn(ref(row), "materiał nie ma opisu dla osób, które nie widzą obrazu");
        if (!material && row.material?.trim()) warn(ref(row), "nie rozpoznaję linku w kolumnie materiał, krok pokaże się bez niego");
        steps.push(material ? { ...res.step, material } : res.step);
      }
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
