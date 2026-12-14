// Czysta logika karty rozwoju i heatmapy (bez I/O).
//
// Luka pewności: normalizujemy pewność (1..5 → 0..1) i wynik (średnia 1..3 → 0..1),
// luka = pewność − wynik. Powyżej +0.3 to "ślepa plamka" (przeceniam się),
// poniżej −0.3 "niedoszacowanie" (umiem więcej, niż myślę).

export const GAP_THRESHOLD = 0.3;
/** Poniżej tylu osób heatmapa nie pokazuje wartości, żeby nie dało się wskazać jednej osoby. */
export const MIN_GROUP_SIZE = 3;

export type GapKind = "BLIND_SPOT" | "UNDERESTIMATE" | "CALIBRATED";

export function normalizeConfidence(confidence: number): number {
  return (confidence - 1) / 4;
}

export function normalizeResult(average: number): number {
  return (average - 1) / 2;
}

export function confidenceGap(confidence: number, average: number): number {
  return Math.round((normalizeConfidence(confidence) - normalizeResult(average)) * 100) / 100;
}

export function classifyGap(gap: number): GapKind {
  if (gap > GAP_THRESHOLD) return "BLIND_SPOT";
  if (gap < -GAP_THRESHOLD) return "UNDERESTIMATE";
  return "CALIBRATED";
}

/** Poziom 1..3 z średniej (zaokrąglenie do najbliższego). */
export function levelFromAverage(average: number): 1 | 2 | 3 {
  return Math.min(3, Math.max(1, Math.round(average))) as 1 | 2 | 3;
}

export function mean(values: number[]): number | null {
  if (values.length === 0) return null;
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export interface QuestOutcome {
  questId: string;
  competencyIds: string[];
  /** Średnia ważona rubryki 1..3. */
  average: number;
  /** Pewność przed questem 1..5. */
  confidence: number;
}

export interface CompetencyOutcome {
  competencyId: string;
  average: number; // 1..3
  level: 1 | 2 | 3;
  avgConfidence: number; // 1..5
  gap: number;
  gapKind: GapKind;
  questIds: string[];
}

/** Wynik kompetencji = średnia z questów, które ją mierzą (tylko ocenione). */
export function aggregateCompetencies(outcomes: QuestOutcome[]): Map<string, CompetencyOutcome> {
  const grouped = new Map<string, QuestOutcome[]>();
  for (const o of outcomes) {
    for (const id of o.competencyIds) grouped.set(id, [...(grouped.get(id) ?? []), o]);
  }
  const result = new Map<string, CompetencyOutcome>();
  for (const [competencyId, list] of grouped) {
    const average = mean(list.map((o) => o.average)) as number;
    const avgConfidence = mean(list.map((o) => o.confidence)) as number;
    const gap = confidenceGap(avgConfidence, average);
    result.set(competencyId, {
      competencyId,
      average: Math.round(average * 100) / 100,
      level: levelFromAverage(average),
      avgConfidence: Math.round(avgConfidence * 100) / 100,
      gap,
      gapKind: classifyGap(gap),
      questIds: list.map((o) => o.questId),
    });
  }
  return result;
}

export const EXPERIENCE_LEVELS = ["BRAK", "PODSTAWY", "ZAAWANSOWANY"] as const;
export type Experience = (typeof EXPERIENCE_LEVELS)[number];

export function experienceScore(e: string): number | null {
  const i = EXPERIENCE_LEVELS.indexOf(e as Experience);
  return i < 0 ? null : i; // 0..2
}
