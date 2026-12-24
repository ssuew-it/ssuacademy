import { describe, expect, it } from "vitest";
import { DRAFT_TTL_MS, clearDraft, draftKey, loadDraft, saveDraft } from "../src/lib/draft.ts";

function store() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
  };
}
const KEY = draftKey("ala", "P-A");
const draft = { confidence: 3, started: true, text: "Mój lead", link: "https://x.pl", choice: "Post B" };

describe("szkic odpowiedzi", () => {
  it("wraca taki sam po zamknięciu karty", () => {
    const s = store();
    saveDraft(s, KEY, draft, 1000);
    expect(loadDraft(s, KEY, 2000)).toEqual(draft);
  });
  it("jest osobny dla osoby i questa", () => {
    const s = store();
    saveDraft(s, KEY, draft, 0);
    expect(loadDraft(s, draftKey("ola", "P-A"), 0)).toBeNull();
    expect(loadDraft(s, draftKey("ala", "P-B"), 0)).toBeNull();
  });
  it("znika po oddaniu i wygasa po 30 dniach", () => {
    const s = store();
    saveDraft(s, KEY, draft, 0);
    expect(loadDraft(s, KEY, DRAFT_TTL_MS + 1)).toBeNull();
    saveDraft(s, KEY, draft, 0);
    clearDraft(s, KEY);
    expect(loadDraft(s, KEY, 1)).toBeNull();
  });
  it("uszkodzony zapis i zablokowana pamięć niczego nie psują", () => {
    const s = store();
    s.setItem(KEY, "{zepsute");
    expect(loadDraft(s, KEY)).toBeNull();
    const blocked = {
      getItem: () => { throw new Error("blokada"); },
      setItem: () => { throw new Error("blokada"); },
      removeItem: () => { throw new Error("blokada"); },
    };
    expect(() => saveDraft(blocked, KEY, draft)).not.toThrow();
    expect(loadDraft(blocked, KEY)).toBeNull();
    expect(loadDraft(null, KEY)).toBeNull();
  });
  it("bez poprawnej pewności wraca do pierwszego kroku", () => {
    const s = store();
    s.setItem(KEY, JSON.stringify({ ...draft, confidence: 9, savedAt: 0 }));
    expect(loadDraft(s, KEY, 1)).toMatchObject({ confidence: null, started: false, text: "Mój lead" });
  });
});
