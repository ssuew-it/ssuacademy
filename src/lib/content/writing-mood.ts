import type { Pose } from "../../components/mascot.tsx";

export interface WritingState {
  needsText: boolean;
  needsLink: boolean;
  needsChoice: boolean;
  text: string;
  link: string;
  choice: string;
}

/** Reakcja Nastukana na postęp pisania. Mówi tylko o wypełnieniu pól, nigdy o jakości odpowiedzi. */
export function writingMood(s: WritingState): { pose: Pose; text: string } {
  const parts = [
    s.needsText && s.text,
    s.needsLink && s.link,
    s.needsChoice && s.choice,
  ].filter((p): p is string => p !== false);
  const filled = parts.filter((p) => p.trim()).length;
  if (filled === 0) return { pose: "mysli", text: "Przeczytaj polecenie dwa razy. Ja też tak robię." };
  if (filled < parts.length) return { pose: "olsnienie", text: "Dobrze idzie! Zostało jeszcze coś do uzupełnienia." };
  return { pose: "wspiera", text: "Wszystko wypełnione. Rzuć okiem ostatni raz i oddawaj!" };
}
