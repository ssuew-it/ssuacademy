export type Mood = "poranek" | "poludnie" | "wieczor";

export function moodForHour(hour: number): Mood {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 5 && h <= 10) return "poranek";
  if (h >= 11 && h <= 16) return "poludnie";
  return "wieczor";
}

export const MOOD_COLORS: Record<Mood, { from: string; to: string }> = {
  poranek: { from: "#ffd0a0", to: "#ffe8cc" },
  poludnie: { from: "#8fd3ff", to: "#d2ecff" },
  wieczor: { from: "#c3bfff", to: "#e4e1ff" },
};

function channel(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

export function contrastRatio(fg: string, bg: string): number {
  const [a, b] = [luminance(fg), luminance(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

// Kolor i krycie chmur nieba (src/app/globals.css: .sky-shape). Krycie musi zgadzać się z CSS.
// Chmury są jaśniejsze od tła, więc tekst na nich ma zawsze większy kontrast niż na samym niebie.
export const SKY_SHAPE_COLORS = ["#ffffff"] as const;
export const SKY_SHAPE_OPACITY = 0.75;

export function blend(fg: string, bg: string, alpha: number): string {
  const f = parseInt(fg.slice(1), 16);
  const b = parseInt(bg.slice(1), 16);
  const mix = (shift: number) =>
    Math.round(((f >> shift) & 255) * alpha + ((b >> shift) & 255) * (1 - alpha));
  return "#" + [16, 8, 0].map((sh) => mix(sh).toString(16).padStart(2, "0")).join("");
}
