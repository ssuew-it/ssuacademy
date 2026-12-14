export type Mood = "poranek" | "poludnie" | "wieczor";

export function moodForHour(hour: number): Mood {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 5 && h <= 10) return "poranek";
  if (h >= 11 && h <= 16) return "poludnie";
  return "wieczor";
}

export const MOOD_COLORS: Record<Mood, { from: string; to: string }> = {
  poranek: { from: "#fff3e0", to: "#fde4d0" },
  poludnie: { from: "#e4efff", to: "#d3e4fb" },
  wieczor: { from: "#eef0fd", to: "#e1e5f8" },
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
