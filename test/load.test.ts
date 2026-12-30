import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { sheets_v4 } from "googleapis";
import { SheetsRepository } from "../src/lib/repo/sheets-repository.ts";
import { TABS, headersOf, type Row, type TabKey } from "../src/lib/repo/schema.ts";
import { getBadges } from "../src/lib/services/badges.ts";
import { acceptConsent, getDashboard, getQuest, submitQuest } from "../src/lib/services/participant.ts";
import { loadActor } from "../src/lib/auth/authorize.ts";

// Dzień startu: dużo osób naraz, a Google liczy całą aplikację jako jedno konto
// (60 odczytów i 60 zapisów na minutę). Arkusz jest udawany, serwisy i repozytorium prawdziwe.
const LIMIT = 60;
const LATENCY_MS = 300;
const MINUTE = 60_000;

function quotaError() {
  return Object.assign(new Error("Quota exceeded"), { status: 429 });
}

class FakeSheet {
  data = new Map<string, string[][]>();
  reads: number[] = [];
  writes: number[] = [];
  rejected = 0;

  seed<T extends TabKey>(tab: T, rows: Partial<Row<T>>[]) {
    const keys = Object.keys(TABS[tab].columns);
    this.data.set(TABS[tab].sheet, [headersOf(tab), ...rows.map((r) => keys.map((k) => (r as Record<string, string>)[k] ?? ""))]);
  }

  private async use(log: number[]) {
    const now = Date.now();
    log.push(now);
    const over = log.filter((t) => t > now - MINUTE).length > LIMIT;
    if (over) this.rejected++;
    await new Promise((r) => setTimeout(r, LATENCY_MS));
    if (over) throw quotaError();
  }

  private rows(range: string) {
    const values = this.data.get(range.replace(/^'|'(!.*)?$/g, ""));
    if (!values) throw Object.assign(new Error("Unable to parse range"), { status: 400 });
    return values.map((r) => [...r]);
  }

  client() {
    return {
      spreadsheets: {
        values: {
          get: async ({ range }: { range: string }) => {
            await this.use(this.reads);
            return { data: { values: this.rows(range) } };
          },
          batchGet: async ({ ranges }: { ranges: string[] }) => {
            await this.use(this.reads);
            return { data: { valueRanges: ranges.map((r) => ({ values: this.rows(r) })) } };
          },
          append: async ({ range, requestBody }: { range: string; requestBody: { values: string[][] } }) => {
            await this.use(this.writes);
            this.data.get(range.replace(/'/g, ""))!.push(...requestBody.values);
          },
        },
      },
    } as unknown as sheets_v4.Sheets;
  }

  peak(log: number[]) {
    return Math.max(0, ...log.map((t) => log.filter((u) => u > t - MINUTE && u <= t).length));
  }
}

const QUESTS = ["Q1", "Q2", "Q3", "Q4"];
const mail = (i: number) => `osoba${i}@samorzad.ue.wroc.pl`;

function startDay(people: number) {
  const sheet = new FakeSheet();
  sheet.seed("config", [{ semester: "S", deadline: "2027-03-07", clauseVersion: "v3" }]);
  sheet.seed("members", Array.from({ length: people }, (_, i) => ({
    email: mail(i), fullName: `Osoba ${i}`, committee: "HR", roles: "UCZESTNIK", track: "DZIAŁACZ", active: "TRUE",
  })));
  sheet.seed("quests", QUESTS.map((id, i) => ({
    id, committee: "HR", order: String(i + 1), title: id, prompt: "Napisz", answerType: "TEKST", gradingMode: "RUBRYKA", active: "TRUE",
  })));
  sheet.seed("scenarios", QUESTS.flatMap((q) => ["a", "b", "c"].map((v) => ({
    id: `${q}-${v}`, questId: q, project: v, message: `Wariant ${v}`, active: "TRUE",
  }))));
  for (const tab of ["submissions", "events", "ratings", "badges", "modules", "lessons", "steps"] as const) sheet.seed(tab, []);
  return sheet;
}

/** Każda osoba: strona główna, zgoda, cztery questy. Żądania trafiają na zmianę do różnych instancji. */
async function simulate(people: number, instances: number, arrivalMs: number, questMs: number) {
  const sheet = startDay(people);
  const repos = Array.from({ length: instances }, () => new SheetsRepository(sheet.client(), "sheet"));
  let turn = 0;
  const failures: string[] = [];
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const step = async (name: string, fn: (repo: SheetsRepository) => Promise<unknown>) => {
    try {
      await fn(repos[turn++ % instances]);
    } catch (err) {
      failures.push(`${name}: ${(err as Error).message}`);
    }
  };
  const home = (email: string) => async (repo: SheetsRepository) => {
    await loadActor(repo, email);
    const d = await getDashboard(repo, email, new Date());
    if (d.consented) await getBadges(repo, email);
  };
  const person = async (i: number) => {
    const email = mail(i);
    await sleep((arrivalMs * i) / people);
    await step("strona główna", home(email));
    await sleep(20_000);
    await step("zgoda", (r) => acceptConsent(r, email, new Date()));
    // Druga instancja widzi zgodę dopiero po wygaśnięciu pamięci podręcznej.
    await sleep(16_000);
    for (const [n, q] of QUESTS.entries()) {
      await step("otwarcie questa", (r) => getQuest(r, email, q));
      await sleep(questMs + ((i * 7 + n * 13) % 30) * 1000);
      await step("oddanie questa", (r) => submitQuest(r, email, { questId: q, confidence: 3, text: "Odpowiedź na zadanie" }));
      await sleep(16_000);
      await step("strona główna", home(email));
    }
  };
  let left = people;
  for (let i = 0; i < people; i++) void person(i).finally(() => left--);
  while (left > 0) await vi.advanceTimersByTimeAsync(1000);
  return {
    failures,
    reads: sheet.peak(sheet.reads),
    writes: sheet.peak(sheet.writes),
    submitted: sheet.data.get(TABS.submissions.sheet)!.length - 1,
  };
}

describe("dzień startu: limit Google Sheets", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date("2027-02-01T18:00:00Z") });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it.each([
    { people: 40, instances: 1, minutes: 10 },
    { people: 40, instances: 3, minutes: 1 },
    { people: 40, instances: 5, minutes: 10 },
    { people: 100, instances: 3, minutes: 30 },
    { people: 100, instances: 3, minutes: 10 },
  ])("$people osób w $minutes min, serwery: $instances", async ({ people, instances, minutes }) => {
    const r = await simulate(people, instances, minutes * MINUTE, 5 * MINUTE);
    expect(r.failures).toEqual([]);
    expect(r.submitted).toBe(people * QUESTS.length);
  }, 60_000);
});
