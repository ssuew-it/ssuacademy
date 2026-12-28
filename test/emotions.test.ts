import { describe, expect, it } from "vitest";
import { COMMITTEES } from "../src/lib/auth/authorize.ts";
import { attentionNote } from "../src/lib/content/attention.ts";
import { celebrationPose } from "../src/lib/content/quest-rain.ts";
import { errorNote, sendingNote } from "../src/lib/content/waiting.ts";
import { POSE_IDS } from "../src/lib/mascot-assets.ts";

const min = 60_000;

describe("czekanie na zapis", () => {
  it("zmienia komunikat, gdy zapis się przeciąga, i na początku mówi, co się dzieje", () => {
    const texts = [0, 5_000, 12_000].map((ms) => sendingNote(ms, "Wysyłam odpowiedź…").text);
    expect(texts[0]).toBe("Wysyłam odpowiedź…");
    expect(new Set(texts).size).toBe(3);
  });

  it("dopiero przy dłuższym czekaniu pojawia się klepsydra", () => {
    expect(sendingNote(0, "x").pose).toBe("wysyla");
    expect(sendingNote(12_000, "x").pose).toBe("czeka");
  });
});

describe("błąd strony", () => {
  it("po kolejnej nieudanej próbie nie powtarza tego samego, tylko mówi, co dalej", () => {
    expect(errorNote(0)).not.toBe(errorNote(2));
    expect(errorNote(2)).toMatch(/kontakt@samorzad\.ue\.wroc\.pl/);
  });
});

describe("utrata uwagi przy zadaniu", () => {
  it("nie przeszkadza w pisaniu ani w krótkim zerknięciu do innej karty", () => {
    expect(attentionNote({ idleMs: 30_000, awayMs: null, started: false })).toBeNull();
    expect(attentionNote({ idleMs: 0, awayMs: 10_000, started: true })).toBeNull();
  });

  it("po powrocie z innej karty wita i przypomina, że szkic czeka", () => {
    expect(attentionNote({ idleMs: 0, awayMs: 2 * min, started: true })).toMatchObject({ pose: "hej", text: expect.stringMatching(/szkic/i) });
  });

  it("po dłuższej ciszy podpowiada pierwszy mały krok, inny przed rozpoczęciem pisania", () => {
    const before = attentionNote({ idleMs: 2 * min, awayMs: null, started: false });
    const during = attentionNote({ idleMs: 2 * min, awayMs: null, started: true });
    expect(before?.pose).toBe("hej");
    expect(during?.text).not.toBe(before?.text);
  });
});

describe("świętowanie po queście", () => {
  it("każda Komisja ma własny ruch Nastukana", () => {
    const poses = COMMITTEES.map(celebrationPose);
    expect(new Set(poses).size).toBe(COMMITTEES.length);
    for (const p of poses) expect(POSE_IDS).toContain(p);
    expect(celebrationPose("NIEZNANA")).toBe("swietuje");
  });
});
