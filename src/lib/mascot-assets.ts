// Pozy Nastukana i ich pliki. Statyczne WebP (public/mascot) generuje `npm run mascot`
// z design/mascot-v3/poses, a pętle klatkowe (public/mascot/loops) skrypt
// scripts/make-mascot-loop.py z design/mascot-v3/loops-src.
// Sceny Komisji promocja, kz, dijk i hr składa scripts/compose-mascot-loop.mjs.
export const POSE_IDS = [
  "wita", "mysli", "swietuje", "wspiera", "spi", "olsnienie",
  // czekanie, zapis, nerwy, utrata uwagi
  "czeka", "wysyla", "oddech", "hej",
  // świętowanie po queście, po jednej na Komisję
  "promocja", "kz", "dijk", "hr", "finanse", "administracja",
] as const;
export type PoseId = (typeof POSE_IDS)[number];

export const staticSrc = (pose: PoseId): string => `/mascot/${pose}.webp`;
export const loopSrc = (pose: PoseId): string => `/mascot/loops/${pose}.webp`;
