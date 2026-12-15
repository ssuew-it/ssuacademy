// Pozy Nastukana i ich pliki. Statyczne WebP (public/mascot) generuje `npm run mascot`
// z design/mascot-v3/poses, a pętle klatkowe (public/mascot/loops) skrypt
// scripts/make-mascot-loop.py z design/mascot-v3/loops-src.
export const POSE_IDS = ["wita", "mysli", "swietuje", "wspiera", "spi", "olsnienie"] as const;
export type PoseId = (typeof POSE_IDS)[number];

export const staticSrc = (pose: PoseId): string => `/mascot/${pose}.webp`;
export const loopSrc = (pose: PoseId): string => `/mascot/loops/${pose}.webp`;
