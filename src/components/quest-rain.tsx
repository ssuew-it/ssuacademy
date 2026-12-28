import type { ReactNode } from "react";
import { rainPieces, type RainShape } from "@/lib/content/quest-rain";

const NAVY = "#1b3550";
const YELLOW = "#ffce26";
const ORANGE = "#e8590c";
const GREEN = "#1f7a3d";
const BLUE = "#2b6cb0";
const outline = { stroke: NAVY, strokeWidth: 2, strokeLinejoin: "round", strokeLinecap: "round" } as const;

// Rysunki 40 × 40 w stylu Nastukana: płaskie kolory i granatowy kontur.
const SHAPES: Record<RainShape, ReactNode> = {
  confetti: <rect x="14" y="10" width="12" height="20" rx="3" fill={YELLOW} />,
  banknote: (
    <g {...outline}>
      <rect x="3" y="10" width="34" height="20" rx="3" fill="#8fd19e" />
      <circle cx="20" cy="20" r="6" fill="#d8f3dc" />
      <path d="M8 15v10M32 15v10" stroke={GREEN} />
    </g>
  ),
  coin: (
    <g {...outline}>
      <circle cx="20" cy="20" r="13" fill={YELLOW} />
      <circle cx="20" cy="20" r="8" fill="#ffe27a" stroke="#c99700" />
    </g>
  ),
  paper: (
    <g {...outline}>
      <path d="M9 4h15l8 8v24H9z" fill="#fff" />
      <path d="M24 4v8h8" fill="#dbe7f3" />
      <path d="M14 18h13M14 24h13M14 30h8" stroke={BLUE} />
    </g>
  ),
  stamp: (
    <g {...outline}>
      <path d="M16 20c0-4-3-5-3-9a7 7 0 0 1 14 0c0 4-3 5-3 9z" fill={ORANGE} />
      <rect x="8" y="20" width="24" height="8" rx="2" fill="#f3a26d" />
      <path d="M9 34h22" />
    </g>
  ),
  megaphone: (
    <g {...outline}>
      <path d="M12 23l3 11h5l-3-11z" fill={NAVY} />
      <path d="M6 15h9l17-9v26l-17-9H6z" fill={ORANGE} />
      <path d="M15 15v8" />
    </g>
  ),
  photo: (
    <g {...outline}>
      <rect x="5" y="6" width="30" height="28" rx="3" fill="#fff" />
      <path d="M9 26l7-9 6 7 3-3 6 5z" fill={GREEN} />
      <circle cx="27" cy="13" r="3" fill={YELLOW} />
    </g>
  ),
  envelope: (
    <g {...outline}>
      <rect x="4" y="9" width="32" height="22" rx="3" fill="#fff" />
      <path d="M5 11l15 11 15-11" fill="#dbe7f3" />
    </g>
  ),
  bubble: (
    <g {...outline}>
      <path d="M8 7h24a3 3 0 0 1 3 3v14a3 3 0 0 1-3 3H18l-8 7v-7H8a3 3 0 0 1-3-3V10a3 3 0 0 1 3-3z" fill={YELLOW} />
      <path d="M12 14h16M12 20h10" />
    </g>
  ),
  book: (
    <g {...outline}>
      <path d="M20 10c-4-3-9-4-15-3v23c6-1 11 0 15 3 4-3 9-4 15-3V7c-6-1-11 0-15 3z" fill="#9cc4ec" />
      <path d="M20 10v23" />
    </g>
  ),
  cap: (
    <g {...outline}>
      <path d="M11 19v9c5 4 13 4 18 0v-9" fill={BLUE} />
      <path d="M20 8L3 16l17 8 17-8z" fill={BLUE} />
      <path d="M34 18v10" stroke={ORANGE} />
    </g>
  ),
  heart: (
    <path
      {...outline}
      d="M20 34C8 26 5 20 5 15a8 8 0 0 1 15-4 8 8 0 0 1 15 4c0 5-3 11-15 19z"
      fill={ORANGE}
    />
  ),
  person: (
    <g {...outline}>
      <path d="M7 35c0-9 5-14 13-14s13 5 13 14z" fill={GREEN} />
      <circle cx="20" cy="13" r="8" fill="#ffd9b0" />
    </g>
  ),
};

/** Dekoracja na cały ekran, pod panelem wyniku. Znika przy prefers-reduced-motion. */
export function QuestRain({ committee }: { committee: string }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-30 overflow-hidden">
      {rainPieces(committee).map((p, i) => (
        <span
          key={i}
          className="rain-track absolute top-0"
          style={{ left: `${p.left}%`, animationDelay: `${p.delayMs}ms`, animationDuration: `${p.durationMs}ms` }}
        >
          <svg
            viewBox="0 0 40 40"
            width={p.size}
            height={p.size}
            className="rain-piece block"
            style={{ "--tilt": `${p.tilt}deg` } as React.CSSProperties}
          >
            {SHAPES[p.shape]}
          </svg>
        </span>
      ))}
    </div>
  );
}
