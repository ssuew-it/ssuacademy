import type { PoseId } from "../mascot-assets.ts";

// Co spada z góry ekranu po oddaniu questa. Każda Komisja ma swoje rekwizyty.
export type RainShape =
  | "confetti"
  | "banknote"
  | "coin"
  | "paper"
  | "stamp"
  | "megaphone"
  | "photo"
  | "envelope"
  | "bubble"
  | "book"
  | "cap"
  | "heart"
  | "person";

const RAIN: Record<string, RainShape[]> = {
  FINANSE: ["banknote", "coin"],
  ADMINISTRACJA: ["paper", "stamp"],
  PROMOCJA: ["megaphone", "photo"],
  KZ: ["envelope", "bubble"],
  DIJK: ["book", "cap"],
  HR: ["person", "heart"],
};

export const rainFor = (committee: string): RainShape[] => RAIN[committee] ?? ["confetti"];

const CELEBRATION: Record<string, PoseId> = {
  FINANSE: "finanse",
  ADMINISTRACJA: "administracja",
  PROMOCJA: "promocja",
  KZ: "kz",
  DIJK: "dijk",
  HR: "hr",
};

/** Ruch Nastukana na ekranie „Quest oddany!”. */
export const celebrationPose = (committee: string): PoseId => CELEBRATION[committee] ?? "swietuje";

export interface RainPiece {
  shape: RainShape;
  /** Pozycja w procentach szerokości ekranu. */
  left: number;
  delayMs: number;
  durationMs: number;
  size: number;
  tilt: number;
}

const COUNT = 48;

/** Układ jest wyliczony, a nie losowy, więc serwer i przeglądarka dają to samo. */
export function rainPieces(committee: string): RainPiece[] {
  const shapes = rainFor(committee);
  return Array.from({ length: COUNT }, (_, i) => ({
    shape: shapes[i % shapes.length],
    left: (i * 37) % 97,
    delayMs: (i * i * 97) % 1700,
    durationMs: 2200 + ((i * i * 53) % 1000),
    size: 38 + ((i * 7) % 26),
    tilt: 12 + ((i * 11) % 24),
  }));
}
