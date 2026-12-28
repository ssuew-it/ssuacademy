import { describe, expect, it } from "vitest";
import { writingMood } from "../src/lib/content/writing-mood.ts";

const base = { needsText: true, needsLink: false, needsChoice: false, text: "", link: "", choice: "" };

describe("Nastukan przy pisaniu odpowiedzi", () => {
  it("myśli, zanim cokolwiek powstanie", () => {
    expect(writingMood(base).pose).toBe("mysli");
    expect(writingMood({ ...base, text: "   " }).pose).toBe("mysli");
  });

  it("ma olśnienie, gdy praca trwa, ale czegoś jeszcze brakuje", () => {
    expect(writingMood({ ...base, needsLink: true, text: "Zaczynam" }).pose).toBe("olsnienie");
  });

  it("kibicuje, gdy wszystkie części są wypełnione", () => {
    expect(writingMood({ ...base, text: "Gotowe" }).pose).toBe("wspiera");
  });
});
