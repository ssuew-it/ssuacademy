// Szkic odpowiedzi na questa w przeglądarce, żeby zamknięcie karty nie kasowało pracy.
// Czysta logika na wstrzykniętym Storage. Zablokowana pamięć nie może zepsuć questa.
export interface QuestDraft {
  confidence: number | null;
  /** Czy uczestnik widział już polecenie. Wtedy nie wracamy do pytania o pewność. */
  started: boolean;
  text: string;
  link: string;
  choice: string;
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export const DRAFT_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function draftKey(owner: string, questId: string): string {
  return `ssu:draft:${owner}:${questId}`;
}

export function browserStorage(): Store | null {
  try {
    const s = window.localStorage;
    s.setItem("ssu:probe", "1");
    s.removeItem("ssu:probe");
    return s;
  } catch {
    return null;
  }
}

export function saveDraft(store: Store | null, key: string, draft: QuestDraft, now = Date.now()): void {
  try {
    store?.setItem(key, JSON.stringify({ ...draft, savedAt: now }));
  } catch {
    // Brak miejsca w pamięci: quest działa dalej, tylko bez szkicu.
  }
}

export function clearDraft(store: Store | null, key: string): void {
  try {
    store?.removeItem(key);
  } catch {
    // jw.
  }
}

const str = (v: unknown) => (typeof v === "string" ? v : "");

export function loadDraft(store: Store | null, key: string, now = Date.now()): QuestDraft | null {
  try {
    const raw = store?.getItem(key);
    if (!raw) return null;
    const v = JSON.parse(raw) as Record<string, unknown> | null;
    if (!v || typeof v.savedAt !== "number" || now - v.savedAt > DRAFT_TTL_MS) {
      clearDraft(store, key);
      return null;
    }
    const c = v.confidence;
    const confidence = typeof c === "number" && Number.isInteger(c) && c >= 1 && c <= 5 ? c : null;
    return {
      confidence,
      started: v.started === true && confidence !== null,
      text: str(v.text),
      link: str(v.link),
      choice: str(v.choice),
    };
  } catch {
    clearDraft(store, key);
    return null;
  }
}
