# Odznaki i zdobywane zamrożenie serii (etap 4a) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Odznaki (trwałe, ogólne dla platformy) i zdobywane zamrożenie serii, wyliczane z istniejących zdarzeń, z jedną małą zakładką arkusza na zapis "odznakę pokazano".

**Architecture:** Czysta funkcja `replayStreak` przechodzi dni aktywności chronologicznie i zwraca serię, zapas zamrożeń, najdłuższą serię i liczbę powrotów. Odznaki to dane (`BADGES`) z regułami nad kontekstem. Serwis `badges.ts` łączy to z danymi uczestnika i tabelą `Odznaki`. UI: pasek górny, półka na karcie, pop-in na stronie głównej.

**Tech Stack:** Next.js (App Router, wersja z `node_modules/next/dist/docs/`), TypeScript, Vitest, Google Sheets przez `Repository`, Tailwind, CSS keyframes.

**Spec:** `docs/superpowers/specs/2026-12-15-odznaki-zamrozenia-design.md`

## Global Constraints

- Przed pisaniem kodu Next.js przeczytać odpowiedni przewodnik w `node_modules/next/dist/docs/` (AGENTS.md).
- Praca po polsku (teksty UI i komentarze), identyfikatory kodu po angielsku. Żadnych wymyślonych treści merytorycznych.
- Bez nowych zależności. Bez zapisów do arkusza na ścieżce odczytu (zapis tylko akcją serwerową po zamknięciu pop-inu).
- Zamrożenie: 1 za każde pełne 7 dni serii (dzień 7, 14, 21...), zapas max 2, zużywa się samo przy opuszczeniu dokładnie jednego dnia, zamrożony dzień liczy się do serii, zapas nie przepada przy zerwaniu serii.
- Progi serii: 3, 7, 14, 30, 60, 90, 120, 180 dni (najdłuższa seria w historii, trwałe).
- *Powrót*: aktywność po co najmniej 3 dniach bez aktywności (`dayDiff` między aktywnościami ≥ 4).
- Odznaki nigdy nie są odbierane. Żadnych rankingów, porównań, liczników "brakuje Ci...", komunikatów o stracie.
- `prefers-reduced-motion`, WCAG 2.1 AA (stan odznaki tekstem, nie samym kolorem), cele dotyku min. 44 px, telefon pierwszy (max-w-md, sprawdzić 320 px).
- Serduszka NIE wchodzą (etap 4b). Matryca Kompetencji nigdy nie zabiera serduszek.
- Dni liczymy przez `dayKey`/`dayDiff` (strefa Europe/Warsaw).
- Trailer commitów: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Merge do `main` = deploy produkcyjny, robi go użytkownik po swoim "zmerguj na main".

## Review Focus

1. Podrobione `badgeId` w akcji "pokazano" (np. `streak-180` bez zasług): nic nie jest zapisywane. (Task 3)
2. Odznaka raz pokazana pozostaje zdobyta, nawet gdy dane z bieżącego semestru jej nie potwierdzają. (Task 3)
3. Podwójne kliknięcie / powtórzone wywołanie akcji nie dubluje wierszy w `Odznaki`. (Task 3)
4. Seria przez granicę roku (30.12 → 1.01) i dni w nieposortowanym wejściu z duplikatami liczone poprawnie. (Task 1)
5. Osoba bez żadnych zdarzeń: pusta półka, zero zamrożeń, brak pop-inu, brak błędu; reviewer bez roli uczestnika dostaje `ForbiddenError`, nie pusty wynik. (Task 3)

---

### Task 0: Gałąź

- [ ] **Step 1:** `git switch -c odznaki-4a` z aktualnego `main` (repo jest na odłączonym HEAD; `git switch main` jeśli trzeba, potem nowa gałąź). Oczekiwane: `git branch --show-current` zwraca `odznaki-4a`.
- [ ] **Step 2:** Commit dokumentów: `git add docs/superpowers/specs/2026-12-15-odznaki-zamrozenia-design.md docs/superpowers/plans/2026-12-15-odznaki-zamrozenia.md` i commit "Projekt i plan odznak oraz zamrożeń serii".

### Task 1: Seria z zamrożeniami (`replayStreak`)

**Files:**
- Create: `src/lib/domain/streak.ts`
- Modify: `src/lib/domain/gamification.ts` (usunąć lokalne `StreakResult`/`computeStreak`, re-eksportować z `streak.ts`; dodać gałąź w `guideLine`)
- Test: `test/gamification.test.ts` (zastąpić blok `describe("seria dni")`, poprawić literał `streak` w `describe` dla `guideLine`), nowy `test/streak.test.ts`

**Interfaces:**
- Produces (w `streak.ts`):
  ```ts
  export interface StreakResult {
    current: number;      // długość serii; 0 gdy martwa
    alive: boolean;
    activeToday: boolean;
    freezeUsed: boolean;  // ostatnia luka przed ostatnią aktywnością (lub dzisiejsza, oczekująca) pokryta zamrożeniem
    freezes: number;      // zapas po uwzględnieniu zamrożenia oczekującego na dziś
    longest: number;      // najdłuższa seria w historii
    comebacks: number;    // ile razy wrócono po ≥3 dniach bez aktywności
  }
  export const FREEZE_EVERY = 7;
  export const FREEZE_CAP = 2;
  export function replayStreak(activityDays: string[], today: string): StreakResult;
  ```
- `gamification.ts` nadal eksportuje `computeStreak` (alias `replayStreak`) i `type StreakResult`, żeby importy w serwisach i testach działały.
- `guideLine` dostaje gałąź przed `streak.alive && streak.current >= 3`: `if (streak.alive && streak.freezeUsed)` zwraca `{ pose: "wspiera", text: "Zamroziłem Ci serię, jesteś na bieżąco." }`.

Algorytm (nie wynika z sygnatury): unikalne dni posortowane rosnąco; `run`, `freezes`, `longest`, `comebacks`, `lastGapFrozen`. Pierwszy dzień: `run=1`. Kolejny dzień z `gap = dayDiff(prev, d)`: `gap==1` → `run++`; `gap==2 && freezes>0` → `freezes--`, `run+=2`, `lastGapFrozen=true`; w przeciwnym razie reset `run=1` (gdy `gap>=4` także `comebacks++`), `lastGapFrozen=false`. Po każdym zwiększeniu `run` z `a` do `b`: za każdą wartość `m` w `a+1..b` podzielną przez 7 `freezes=min(FREEZE_CAP, freezes+1)`. `longest=max`. Na końcu, z `gapT = dayDiff(ostatniDzień, today)`: `gapT<=1` → żywa; `gapT==2 && freezes>0` → żywa, `freezeUsed=true`, `freezes-1` (current bez zmian); inaczej martwa (`current=0`, `activeToday=false`, `freezeUsed=false`, `freezes` bez zmian). Pusty wejście: wszystko 0/false.

- [ ] **Step 1: Write the failing tests** w `test/streak.test.ts` (import `replayStreak` z `../src/lib/domain/streak.ts`). Helper `days(from, n)` generuje n kolejnych kluczy YYYY-MM-DD. Asercje:
  - `replayStreak([], "2026-12-14")` → `{ current: 0, alive: false, freezes: 0, longest: 0, comebacks: 0 }` (toMatchObject).
  - 7 dni od 2026-12-01, today 2026-12-07 → `current 7, freezes 1, longest 7, alive true, activeToday true`.
  - 6 dni, today 2026-12-06 → `freezes 0`.
  - 21 dni od 2026-12-01, today 2026-12-21 → `freezes 2` (limit), `current 21`.
  - 7 dni + `2026-12-09`, today 2026-12-09 → `current 9, freezes 0, freezeUsed true, alive true`.
  - `["2026-12-01","2026-12-03"]`, today 2026-12-03 → `current 1, alive true, freezes 0, freezeUsed false`.
  - 7 dni od 12-01, today 2026-12-09 (wczoraj brak) → `alive true, freezeUsed true, freezes 0, current 7, activeToday false`.
  - 3 dni od 12-01, today 2026-12-05 (bez zapasu) → `alive false, current 0, longest 3`.
  - 7 dni od 12-01, today 2026-12-10 (dwa dni luki) → `alive false, current 0, freezes 1` (zapas zostaje).
  - 14 dni od 12-01 + `2026-12-18`, today 2026-12-18 → `current 1, freezes 2, comebacks 1, longest 14`.
  - `["2026-12-01","2026-12-04"]`, today 2026-12-04 → `comebacks 0` (gap 3 to jeszcze nie powrót); `["2026-12-01","2026-12-05"]` → `comebacks 1`.
  - Granica roku: `["2026-12-30","2026-12-31","2027-01-01"]`, today 2027-01-01 → `current 3`.
  - Wejście nieposortowane z duplikatami `["2026-12-14","2026-12-12","2026-12-14","2026-12-13"]`, today 2026-12-14 → `current 3`.
  - `gamification.test.ts`: `guideLine` z `streak: { current: 8, alive: true, activeToday: false, freezeUsed: true, freezes: 0, longest: 8, comebacks: 0 }` (consented, submitted 1, total 5, cooldownActive false) zwraca tekst `"Zamroziłem Ci serię, jesteś na bieżąco."`.
- [ ] **Step 2:** `npx vitest run test/streak.test.ts` → FAIL (moduł nie istnieje).
- [ ] **Step 3:** Zaimplementować `src/lib/domain/streak.ts` wg algorytmu; w `gamification.ts` usunąć stary `computeStreak`/`StreakResult`, dodać `export { replayStreak as computeStreak } from "./streak.ts"; export type { StreakResult } from "./streak.ts";`, zaktualizować komentarz nagłówka ("jedno zamrożenie darmowo" → zdobywane) i dodać gałąź w `guideLine`.
- [ ] **Step 4:** W `test/gamification.test.ts` usunąć stary blok "seria dni" (pokrywa go `streak.test.ts`), zostawić test duplikatów; poprawić literał `streak` w sekcji `guideLine` o nowe pola. `npm test` → wszystkie PASS; `npm run typecheck` → bez błędów (naprawić ewentualne literały `StreakResult` w `test/` i `src/`).
- [ ] **Step 5: Commit** `git add -A && git commit` z komunikatem "Seria z zdobywanymi zamrożeniami (replayStreak)".

### Task 2: Definicje odznak i plan pop-inów

**Files:**
- Create: `src/lib/domain/badges.ts`
- Test: `test/badges.test.ts`

**Interfaces:**
- Consumes: `StreakResult` z `streak.ts`.
- Produces:
  ```ts
  export type BadgeIcon = "star" | "flame" | "return" | "check" | "trophy";
  export interface BadgeContext {
    submitCount: number;        // liczba zdarzeń typu SUBMIT
    streak: Pick<StreakResult, "longest" | "comebacks">;
    ratedCount: number;         // ile prac osoby ocenił reviewer
    committeeComplete: boolean; // wszystkie questy Komisji oddane (min. 1 quest)
  }
  export interface BadgeDef {
    id: string; name: string; hint: string; icon: BadgeIcon;
    scope: "platforma" | "matryca";
    earned(ctx: BadgeContext): boolean;
  }
  export const STREAK_BADGE_DAYS = [3, 7, 14, 30, 60, 90, 120, 180] as const;
  export const BADGES: BadgeDef[];
  export function earnedBadgeIds(ctx: BadgeContext): string[]; // w kolejności BADGES
  export const POPUP_SUMMARY_THRESHOLD = 3;
  export type PopupPlan<T> = { kind: "none" } | { kind: "single"; items: T[] } | { kind: "summary"; count: number };
  export function planPopups<T>(unseen: T[]): PopupPlan<T>;
  ```
- Identyfikatory i teksty (dokładnie): `first-step` "Pierwszy krok" / "Ukończ pierwszy quest" (icon star, platforma); `streak-N` dla każdego progu, nazwa `Seria N dni`, hint `N dni z rzędu` (icon flame, platforma); `comeback` "Powrót" / "Wróć po przerwie trwającej co najmniej 3 dni" (icon return, platforma); `first-rating` "Pierwsza ocena" / "Reviewer ocenia Twoją pracę" (icon check, matryca); `committee-complete` "Komisja ukończona" / "Oddaj wszystkie questy swojej Komisji" (icon trophy, matryca). Kolejność w `BADGES`: first-step, streak-*, comeback, first-rating, committee-complete.
- `planPopups`: 0 → `none`; 1..3 → `single` z tymi elementami; >3 → `summary` z `count`.

- [ ] **Step 1: Write the failing tests** (`test/badges.test.ts`), kontekst bazowy `{ submitCount: 0, streak: { longest: 0, comebacks: 0 }, ratedCount: 0, committeeComplete: false }`:
  - baza → `earnedBadgeIds` = `[]`.
  - `submitCount: 1` → zawiera `first-step`.
  - `longest: 7` → zawiera `streak-3` i `streak-7`, nie `streak-14`; `longest: 180` → wszystkie 8 odznak serii.
  - `comebacks: 1` → `comeback`; `ratedCount: 1` → `first-rating`; `committeeComplete: true` → `committee-complete`.
  - ids w `BADGES` są unikalne; każda odznaka ma niepuste `name` i `hint`.
  - `planPopups([])` → `{ kind: "none" }`; 3 elementy → `single` z 3; 4 elementy → `{ kind: "summary", count: 4 }`.
- [ ] **Step 2:** `npx vitest run test/badges.test.ts` → FAIL.
- [ ] **Step 3:** Zaimplementować `badges.ts` (odznaki serii generowane z `STREAK_BADGE_DAYS`).
- [ ] **Step 4:** `npx vitest run test/badges.test.ts` → PASS; `npm run typecheck`.
- [ ] **Step 5: Commit** "Definicje odznak i plan pop-inów".

### Task 3: Serwis odznak, zakładka `Odznaki`, akcja serwerowa

**Files:**
- Modify: `src/lib/repo/schema.ts` (nowa zakładka `badges`), `src/lib/services/participant.ts` (wyeksportować `context` jako `loadParticipantContext`), `src/app/actions.ts`, `scripts/retention-report.ts` (dopisać `Odznaki` do listy tabel do anonimizacji w komunikacie z linii 28)
- Create: `src/lib/services/badges.ts`
- Test: `test/badges-service.test.ts`

**Interfaces:**
- Consumes: `BADGES`, `earnedBadgeIds`, `BadgeContext` (Task 2), `computeStreak` (Task 1), `loadParticipantContext`, `authorize`.
- Produces:
  ```ts
  // schema.ts: badges: { sheet: "Odznaki", columns: { email: "email", badgeId: "odznaka_id", shownAt: "pokazano_at" } }
  export interface BadgeView { id: string; name: string; hint: string; icon: BadgeIcon; scope: "platforma" | "matryca"; earned: boolean; unseen: boolean }
  export interface BadgeShelf { badges: BadgeView[]; earnedCount: number; total: number; freezes: number }
  export async function getBadges(repo: Repository, email: string | null | undefined, now?: Date): Promise<BadgeShelf>;
  export async function markBadgesSeen(repo: Repository, email: string | null | undefined, ids: string[], now?: Date): Promise<{ marked: string[] }>;
  // actions.ts
  export async function markBadgesSeenAction(ids: string[]): Promise<{ ok: boolean }>;
  ```
- Zasady: autoryzacja `authorize(repo, email, { role: "participant" }, "badges")` (osoba bez roli uczestnika → `ForbiddenError`). Kontekst odznak: `submitCount` z `myEvents` typu `SUBMIT`; `streak` z `computeStreak(myEvents.map(dayKey), dayKey(now))`; `ratedCount` = liczba `mySubmissions`, których `id` jest w `ratedSubmissionIds`; `committeeComplete` = `quests.length > 0 && quests.every(q => mySubmissions.has(q.id))`. `earned` = wyliczone ∪ identyfikatory z wierszy `Odznaki` tej osoby (odznaka pokazana jest zdobyta na stałe). `unseen` = earned bez wiersza w `Odznaki`. `markBadgesSeen` zapisuje wiersz `{ email, badgeId, shownAt }` tylko dla ids, które są zdobyte i jeszcze nie pokazane (nieznane/niezasłużone/już pokazane ignoruje), zwraca faktycznie zapisane. Akcja łapie `ForbiddenError`/inne błędy → `{ ok: false }` (log przez `console.error` jak w pozostałych akcjach) i NIE woła `revalidatePath`.

- [ ] **Step 1: Write the failing tests** (`MemoryRepository` jak w `test/participant.test.ts`: config, members ALA/REV, quests `PROMOCJA_QUESTS`; zdarzenia seedowane kolumnami `id,email,type,points,at,meta`):
  - ALA bez zdarzeń: `getBadges(..., now)` → `earnedCount 0`, `total === BADGES.length`, wszystkie `unseen: false`, `freezes 0`.
  - ALA z `SUBMIT` w trzy kolejne dni (2026-12-12..14), `now` 2026-12-14 → `first-step` i `streak-3` mają `earned && unseen`, `earnedCount 2`.
  - Po `markBadgesSeen(repo, ALA, ["streak-3"], now)` → zwraca `{ marked: ["streak-3"] }`; ponowny `getBadges`: `streak-3` `earned: true, unseen: false`, `first-step` nadal `unseen: true`.
  - Idempotencja: dwa razy `markBadgesSeen(["streak-3"])` → `repo.readAll("badges")` ma 1 wiersz.
  - Podrobione id: `markBadgesSeen(["streak-180", "nie-ma-takiej"])` → `marked: []`, `readAll("badges")` puste.
  - Unia: seed `badges` `{ email: ALA, badgeId: "streak-7", shownAt: "2026-12-01T10:00:00Z" }` bez zdarzeń → `streak-7` `earned: true, unseen: false`.
  - `first-rating`: seed `submissions` `{ id: "s1", email: ALA, questId: "P-A", semester: "2026/27L", submittedAt: "2026-12-14T10:00:00Z" }` i `ratings` `{ submissionId: "s1" }` → `first-rating` zdobyta.
  - `committee-complete`: zgłoszenia ALA do wszystkich 5 questów PROMOCJI → zdobyta; do 4 → nie.
  - Zamrożenia: ALA z `SUBMIT` przez 7 dni (2026-12-08..14), `now` 2026-12-14 → `freezes 1`.
  - REV (tylko reviewer): `await expect(getBadges(repo, REV)).rejects.toThrow(ForbiddenError)`.
- [ ] **Step 2:** `npx vitest run test/badges-service.test.ts` → FAIL.
- [ ] **Step 3:** Dodać zakładkę w `schema.ts`; wyeksportować `loadParticipantContext` (zmiana nazwy eksportu przy zachowaniu użycia wewnątrz pliku); zaimplementować `badges.ts` i akcję. W `retention-report.ts` dodać `Odznaki` do listy w komunikacie.
- [ ] **Step 4:** `npm test` i `npm run typecheck` → PASS.
- [ ] **Step 5: Commit** "Serwis odznak, zakładka Odznaki i akcja 'pokazano'".

### Task 4: Zamrożenia w górnym pasku

**Files:**
- Modify: `src/components/progress.tsx` (dodać `Snowflake` jako SVG w stylu `Flame`/`Star`), `src/components/participant-shell.tsx`

**Interfaces:**
- Consumes: `ShellStats.streak.freezes` (Task 1, dociera już przez `shellStatsOf`).
- Produces: `export function Snowflake({ className }: { className?: string })`; w pasku element po licznikach serii z `aria-label={`Zamrożenia: ${n}`}` i widoczną liczbą; kolor `text-muted` przy 0.

- [ ] **Step 1:** Dodać `Snowflake` i element w pasku zaraz po liczniku serii, przed paskiem postępu; tekst alternatywny/`aria-label` mówi "Zamrożenia: N" (stan tekstem, nie kolorem).
- [ ] **Step 2:** `npm run typecheck && npm run lint` → bez błędów.
- [ ] **Step 3:** Dev server już działa (nie restartować, reguła użytkownika). Sprawdzić szerokość 320 px: pasek postępu nadal się mieści (jeśli ściśnięty, zmniejszyć odstępy, nie usuwać elementu). Wymaga logowania Google, więc jeśli podglądu nie da się zrobić, zapisać to w podsumowaniu jako niezweryfikowane wizualnie.
- [ ] **Step 4: Commit** "Zamrożenia w górnym pasku".

### Task 5: Półka odznak na karcie

**Files:**
- Create: `src/components/badge-shelf.tsx`, `src/components/badge-icon.tsx`
- Modify: `src/app/card/page.tsx`

**Interfaces:**
- Consumes: `getBadges`, `BadgeView`, `BadgeIcon`.
- Produces: `export function BadgeIcon({ icon, className }: { icon: BadgeIcon; className?: string })` (SVG, `aria-hidden`); `export function BadgeShelf({ shelf }: { shelf: BadgeShelf })`.

- [ ] **Step 1:** `BadgeShelf`: sekcja "Odznaki" z licznikiem `N z M` w nagłówku, lista (`<ul>`) kart. Zdobyta: kolorowa ikona, nazwa, tekst "Zdobyta". Niezdobyta: szara ikona, nazwa i podpowiedź `hint`, tekst "Jeszcze nie zdobyta" (bez liczników braków i bez czerwieni). Odznaki z `scope: "matryca"` w tej samej siatce. Karty są elementami informacyjnymi (nie przyciskami), więc bez wymogu celu dotyku; zachować kontrast AA.
- [ ] **Step 2:** W `card/page.tsx` pobrać `getBadges(getRepository(), email)` w tym samym bloku `try` co karta i wstawić `<BadgeShelf>` po `Guide` (przed sekcjami kompetencji). Przy `ForbiddenError` obowiązuje istniejące przekierowanie.
- [ ] **Step 3:** `npm run typecheck && npm run lint && npm test` → PASS.
- [ ] **Step 4: Commit** "Półka odznak na karcie rozwoju".

### Task 6: Pop-in zdobycia odznaki

**Files:**
- Create: `src/components/badge-popup.tsx`
- Modify: `src/app/page.tsx` (wstawić pop-in dla uczestnika po zgodzie), `src/app/globals.css` (tylko jeśli trzeba wariantu istniejącej animacji `pop-in`; w `prefers-reduced-motion` ma jej nie być)

**Interfaces:**
- Consumes: `getBadges`, `planPopups`, `markBadgesSeenAction`, `Mascot`.
- Produces: `export function BadgePopup({ unseen }: { unseen: { id: string; name: string; hint: string; icon: BadgeIcon }[] })` (komponent kliencki; sam woła `planPopups`).

- [ ] **Step 1:** Zachowanie: plan `none` → nic nie renderuje; `single` → kolejka pojedynczych okien, po jednym naraz (nazwa, `hint`, maskotka `swietuje` z `animated`, przycisk "Super"); `summary` → jedno okno "Masz już N odznak" z linkiem "Zobacz na karcie" (`/card`) i przyciskiem "Super", które po zamknięciu oznacza wszystkie jako pokazane. Przycisk "Super" woła `markBadgesSeenAction([id])` (w trybie summary ze wszystkimi id), potem przechodzi do następnego. Okno ma `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, fokus na przycisku po otwarciu, Escape działa jak "Super", przycisk min. 44 px. Błąd akcji nie blokuje zamknięcia okna (zamyka się i spróbuje ponownie przy następnej wizycie). Pod `prefers-reduced-motion` bez animacji wejścia.
- [ ] **Step 2:** W `page.tsx` w gałęzi uczestnika: `const shelf = await getBadges(repo, email)`; gdy `data.consented`, przekazać `unseen` (odznaki z `unseen: true`) do `<BadgePopup>` obok `<ParticipantDashboard>`. Bez zgody pop-in się nie pokazuje.
- [ ] **Step 3:** `npm run typecheck && npm run lint && npm test` → PASS. Sprawdzić ręcznie, jeśli się da (logowanie Google): pop-in po oddaniu questa i po powrocie na `/`, 320 px, reduced-motion. Czego nie da się zobaczyć, zapisać w podsumowaniu jako niezweryfikowane.
- [ ] **Step 4: Commit** "Pop-in zdobycia odznaki".

### Task 7: Dokumentacja, weryfikacja końcowa i krok produkcyjny

**Files:**
- Modify: `docs/RUNBOOK.md` (krok `npm run setup:sheet` dla nowej zakładki `Odznaki`), `PRODUCT.md` (jedna linijka: odznaki i zamrożenie, bez serduszek w Matrycy)

- [ ] **Step 1:** Dopisać do runbooka: przed wdrożeniem na `main` uruchomić `npm run setup:sheet` (idempotentne, tylko dodaje brakującą zakładkę i nagłówki); w PRODUCT.md zasadę o odznakach trwałych i braku kar.
- [ ] **Step 2:** `npm test && npm run typecheck && npm run lint && npm run build` → wszystko zielone (zanotować liczbę testów; przed zmianą było 76).
- [ ] **Step 3: Commit** "Dokumentacja odznak i zamrożeń".
- [ ] **Step 4:** NIE uruchamiać `setup:sheet` na produkcyjnym arkuszu ani nie pushować/mergować bez wyraźnego "tak" użytkownika (zmiana na produkcji). Zameldować: gałąź `odznaki-4a`, wynik testów, lista rzeczy niezweryfikowanych wizualnie, i poprosić o zgodę na (a) `setup:sheet`, (b) push gałęzi do podglądu Vercel, (c) merge do `main` po sprawdzeniu na telefonie.

## Self-review

- **Pokrycie spec:** zamrożenie (Task 1, 4), odznaki platformy i Matrycy (2, 3), pop-in i półka (5, 6), trwałość i zapis "pokazano" (3), reduced-motion/AA (5, 6), krok produkcyjny i retencja (3, 7), serduszka wyłączone (Global Constraints). Powrót/maskotka przy zużyciu zamrożenia: `guideLine` (Task 1).
- **Spójność typów:** `StreakResult` (Task 1) ma `freezes`, `longest`, `comebacks`, używane w Task 2 (`BadgeContext.streak`) i Task 3/4; `BadgeIcon` z Task 2 używane w Task 3, 5, 6; nazwy `getBadges`, `markBadgesSeen`, `markBadgesSeenAction`, `loadParticipantContext` są zgodne w zadaniach.
- **Znane koszty:** strona `/` i `/card` robią dodatkowy zestaw odczytów arkusza (`getBadges` ładuje kontekst ponownie). Jeśli odczuwalne, następny krok to współdzielenie kontekstu z `getDashboard`; nie robimy tego na zapas.
