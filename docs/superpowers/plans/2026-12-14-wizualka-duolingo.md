# Wizualka Duolingo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ekrany uczestnika dostają szkielet jak w Duolingo, ruchomą maskotkę i żywe błękitne tło, a reviewer i heatmapa zostają spokojne.

**Architecture:** Zamiast grupy tras powstaje serwerowy komponent `ParticipantShell` (górny pasek + dolna nawigacja + tło), który owijają strony `/`, `/card`, `/declarations`. Logikę, którą da się przetestować (statystyki paska, progi bezczynności, nastrój pory dnia, kontrast), wydzielamy do czystych funkcji z testami vitest. Ruch i tło to CSS (keyframes) plus małe komponenty klienckie, bez nowych zależności.

**Tech Stack:** Next.js 16.5.1 (App Router, cacheComponents), React 19, Tailwind 4, vitest 5, TypeScript.

**Spec:** `docs/superpowers/specs/2026-12-14-wizualka-duolingo-design.md`

## Global Constraints

- Przed pisaniem kodu Next.js przeczytać odpowiedni przewodnik w `node_modules/next/dist/docs/` (AGENTS.md: ta wersja ma zmiany łamiące). Strony zależne od sesji zostają w `<Suspense>` (wymóg cacheComponents).
- Teksty UI po polsku, identyfikatory w kodzie po angielsku (nazwy z domeny, np. `Mascot`, zostają).
- `prefers-reduced-motion` respektowane wszędzie: bez dryfu, kołysania, konfetti, crossfade.
- WCAG 2.1 AA: kontrast tekstu min. 4,5:1 także na gradiencie tła, cele dotyku min. 44 px, obsługa klawiaturą, stan nigdy tylko kolorem.
- Telefon jako pierwszy ekran (`max-w-md`), działa od szerokości 320 px.
- Bez nowych zależności npm.
- `/review`, `/review/[id]`, `/heatmap` bez animowanego tła i bez dolnej nawigacji. `/quest/[id]` bez dolnej nawigacji (pełny ekran).
- Brak rankingów, porównań i zawstydzania. Czerwień wyłącznie dla błędów walidacji.
- Nie restartować serwera deweloperskiego. Nie zmieniać arkusza, autoryzacji ani logiki domenowej (`src/lib/domain/*`, `src/lib/repo/*`).
- Każdy etap na osobnej gałęzi (`wizualka-1-szkielet`, `wizualka-2-maskotka`, `wizualka-3-tlo`) od `main`, podgląd Vercel, sprawdzenie na telefonie przez użytkownika, merge dopiero po jego akceptacji.
- Commit kończy się linią `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.
- Progi: bezczynność maskotki 45 s bez interakcji, powrót po przerwie > 12 h (`localStorage`, każdy dostęp w try/catch).
- Paleta „niebo" z makiety C: tło gradient `#e4efff` → `#d3e4fb`, kształty `#b9d3f7` i `#ffe39a`.

## Review Focus

1. Użytkownik bez żadnych questów w Komisji (`quests = []`): szkielet i ścieżka renderują się bez błędu, pasek postępu 0%.
2. Użytkownik bez zgody (`consented = false`): górny pasek pokazuje 0 i 0%, dolna nawigacja działa, żadnych NaN.
3. `localStorage` niedostępny (tryb prywatny, zablokowane dane): powitanie po przerwie nie rzuca wyjątku, maskotka działa bez niego.
4. Liczby 5-cyfrowe (punkty, seria) i szerokość 320 px: górny pasek się nie łamie ani nie wychodzi poza ekran.
5. Granice nastroju pory dnia (godziny 0, 5, 11, 17, 21, 23) i kontrast tekstu na każdym nastroju ≥ 4,5:1.

---

## Etap 1: szkielet (gałąź `wizualka-1-szkielet`)

### Task 1: Statystyki górnego paska i poprawka PRODUCT.md

**Files:**
- Modify: `src/lib/services/participant.ts` (dopisać po `getDashboard`)
- Modify: `PRODUCT.md` (Nastukan to tukan, nie sowa; dopisać zasady ruchu: reduced-motion, spokój w ocenianiu)
- Test: `test/participant.test.ts`

**Interfaces:**
- Produces:
  - `export interface ShellStats { points: number; streak: StreakResult; progress: number }`
  - `export function shellStatsOf(d: Dashboard): ShellStats`
  - `export async function getShellStats(repo: Repository, email: string | null | undefined, now = new Date()): Promise<ShellStats>` (wywołuje `getDashboard` i `shellStatsOf`)

- [ ] **Step 1: Napisać testy** w `test/participant.test.ts`: `shellStatsOf` na dashboardzie Ali przed zgodą zwraca `{ points: 0, progress: 0 }` i `streak.alive === false`; po `acceptConsent` i `submitQuest(good)` zwraca `points` równe `d.points` oraz `progress` większy od 0; dla uczestnika bez questów (Komisja bez aktywnych questów, seed bez wierszy dla jej Komisji) zwraca `progress === 0` i nie rzuca. `getShellStats` dla nieznanego e-maila rzuca `ForbiddenError`.
- [ ] **Step 2: Uruchomić** `npx vitest run test/participant.test.ts` i zobaczyć porażkę (brak eksportu).
- [ ] **Step 3: Zaimplementować** `ShellStats`, `shellStatsOf`, `getShellStats` w `participant.ts`.
- [ ] **Step 4: Uruchomić** `npx vitest run test/participant.test.ts`, wszystko zielone.
- [ ] **Step 5: Poprawić `PRODUCT.md`** i commit: `git add src/lib/services/participant.ts test/participant.test.ts PRODUCT.md && git commit -m "Statystyki górnego paska, poprawka PRODUCT.md (tukan)"`.

### Task 2: ParticipantShell (górny pasek, dolna nawigacja)

**Files:**
- Create: `src/components/participant-shell.tsx` (serwerowy: `ParticipantShell({ stats, children })`)
- Create: `src/components/bottom-nav.tsx` (kliencki, `usePathname`)
- Modify: `src/components/progress.tsx` (kompaktowy wariant `StatPill`, jeśli potrzebny)
- Modify: `src/app/page.tsx`, `src/components/participant-dashboard.tsx`, `src/app/card/page.tsx`, `src/app/declarations/page.tsx`

**Interfaces:**
- Consumes: `ShellStats`, `shellStatsOf`, `getShellStats` (Task 1).
- Produces: `ParticipantShell({ stats: ShellStats; children: React.ReactNode })`, `BottomNav()` z zakładkami: `Questy` → `/`, `Karta` → `/card`, `Umiem` → `/declarations`. Aktywna zakładka ma `aria-current="page"`, pogrubienie i wskaźnik inny niż sam kolor; każda ma min. 44 × 44 px i ikonę SVG (nie emoji).

- [ ] **Step 1: Przeczytać** w `node_modules/next/dist/docs/` rozdziały o layoutach/komponentach klienckich i `usePathname`.
- [ ] **Step 2: Zaimplementować** `BottomNav` (pozycja `fixed` na dole, `env(safe-area-inset-bottom)`) i `ParticipantShell` (górny pasek: seria, punkty, mały pasek postępu z `role="progressbar"`; treść z dolnym paddingiem równym wysokości nawigacji).
- [ ] **Step 3: Owinąć** `ParticipantDashboard` (stats z `shellStatsOf(data)`, bez drugiego pobrania danych) oraz zawartość `/card` i `/declarations` (stats z `getShellStats`). Ekran logowania, ekran „Nastukan się rozgląda" i stany błędu zostają bez szkieletu. Usunąć zdublowane `StatPill`y i pasek postępu z dashboardu, które szkielet przejmuje.
- [ ] **Step 4: Sprawdzić** `npm run typecheck && npm run lint && npm test`, wszystko zielone.
- [ ] **Step 5: Sprawdzić ręcznie** (serwer dev już działa, nie restartować): `/`, `/card`, `/declarations` na szerokości 320 px i 400 px, z 5-cyfrowymi punktami (tymczasowo podstawić wartość w kodzie, cofnąć), bez zgody i bez questów.
- [ ] **Step 6: Commit** `git commit -m "Szkielet uczestnika: górny pasek i dolna nawigacja"`.

### Task 3: Ścieżka questów jako fala

**Files:**
- Modify: `src/components/participant-dashboard.tsx` (`QuestRow` i lista)

**Interfaces:**
- Consumes: `QuestView` (bez zmian).

- [ ] **Step 1: Zmienić** układ `Quests`: węzły przesunięte naprzemiennie (`translateX` w stałym wzorze po indeksie: 0, +36, 0, −36 px), z łączącą linią SVG lub CSS między sąsiadami. Zachować stany (zrobiony, do zrobienia z `pulse-ring`, zablokowany, oddany/czeka na ocenę), opis tekstem pod węzłem, cel dotyku min. 44 px, `aria-label` na linku otwartego questa jak dziś.
- [ ] **Step 2: Sprawdzić** `npm run typecheck && npm run lint`.
- [ ] **Step 3: Sprawdzić ręcznie** 5 questów w różnych stanach i listę pustą (komunikat „Twoja Komisja nie ma jeszcze aktywnych questów…" nadal widoczny).
- [ ] **Step 4: Commit** `git commit -m "Ścieżka questów jako fala"`.

### Task 4: Panel „Sprawdź" po oddaniu questa

**Files:**
- Create: `src/components/check-panel.tsx`
- Modify: `src/components/quest-flow.tsx` (ekran `step === "done"`)
- Modify: `src/app/globals.css` (keyframes `slide-up`, wyłączony przy reduced-motion)

**Interfaces:**
- Produces: `CheckPanel({ points, awaitingReview, guide: { pose: Pose; text: string }, href }: {...})`. `awaitingReview` bierze się z `quest.gradingMode.toUpperCase() === "RUBRYKA"`.

- [ ] **Step 1: Zaimplementować** `CheckPanel`: panel wysuwany od dołu (`slide-up`), zielony z „+N punktów" i „Dalej" przy `awaitingReview === false`; neutralny (kolor `brand-soft`) z „+N punktów" i napisem „Czeka na ocenę reviewera" przy `true`. Nigdy czerwony.
- [ ] **Step 2: Podmienić** ekran „Quest oddany!" w `quest-flow.tsx` na `CheckPanel` z maskotką `swietuje` i istniejącym konfetti; przycisk „Dalej" prowadzi do `/`.
- [ ] **Step 3: Sprawdzić** `npm run typecheck && npm run lint && npm test`.
- [ ] **Step 4: Sprawdzić ręcznie** oddanie questa z RUBRYKĄ i bez niej (dwa warianty panelu), błąd walidacji nadal czerwony i bez panelu, reduced-motion bez animacji.
- [ ] **Step 5: Commit**, następnie `npm run build`, push gałęzi i prośba do użytkownika o sprawdzenie podglądu Vercel na telefonie. Merge do `main` dopiero po jego akceptacji.

---

## Etap 2: maskotka w ruchu (gałąź `wizualka-2-maskotka`, od `main` po merge etapu 1)

### Task 5: Logika bezczynności i powrotu po przerwie

**Files:**
- Create: `src/lib/mascot-behavior.ts`
- Test: `test/mascot-behavior.test.ts`

**Interfaces:**
- Produces:
  - `export const IDLE_MS = 45_000; export const BREAK_MS = 12 * 60 * 60 * 1000;`
  - `export function isIdle(lastInteractionAt: number, now: number): boolean` (`now - last >= IDLE_MS`)
  - `export function isReturnAfterBreak(lastVisitAt: number | null, now: number): boolean` (`null` → `false`, bo pierwsza wizyta nie jest powrotem; `> BREAK_MS` → `true`)
  - `export function readLastVisit(storage: Pick<Storage, "getItem"> | null): number | null` i `export function writeLastVisit(storage: Pick<Storage, "setItem"> | null, now: number): void`, oba łykają wyjątki i zwracają `null`/nic.

- [ ] **Step 1: Napisać testy**: `isIdle` na 44 999 ms (false), 45 000 (true); `isReturnAfterBreak(null, t)` false, dokładnie 12 h false, 12 h + 1 ms true; `readLastVisit` z magazynem rzucającym wyjątek zwraca `null`, z `"abc"` zwraca `null`; `writeLastVisit` z magazynem rzucającym nie rzuca.
- [ ] **Step 2: Uruchomić** `npx vitest run test/mascot-behavior.test.ts`, porażka.
- [ ] **Step 3: Zaimplementować** moduł.
- [ ] **Step 4: Uruchomić** testy, zielone. Commit `git commit -m "Logika bezczynności maskotki"`.

### Task 6: Ruch maskotki

**Files:**
- Modify: `src/components/mascot.tsx` (komponent kliencki `"use client"`)
- Modify: `src/app/globals.css` (keyframes `mascot-bob`, `mascot-squash`, `mascot-hop`, klasy `.mascot-idle`, `.mascot-tap`, `.mascot-hop`, wyłączone przy reduced-motion)
- Modify: `src/components/guide.tsx`

**Interfaces:**
- Consumes: `isIdle`, `isReturnAfterBreak`, `readLastVisit`, `writeLastVisit` (Task 5).
- Produces: `Mascot` z nowymi opcjonalnymi propsami `idleSleep?: boolean` (domyślnie `false`; `true` tylko w `Guide` na dashboardzie), `hopKey?: number` (zmiana wartości wyzwala podskok). Istniejące wywołania `Mascot`/`Guide` działają bez zmian.

- [ ] **Step 1: Zaimplementować** w `Mascot`: ciągłe kołysanie `mascot-bob` (ok. 3 s), squash/stretch po kliknięciu (`<button>`-owa semantyka: `role` i `tabIndex` tylko jeśli klikalna, `aria-hidden` nie, alt jak dziś), crossfade dwóch warstw `Image` przy zmianie `pose` (200 ms), `hopKey` → krótki podskok, `idleSleep` → po `IDLE_MS` bez `pointerdown`/`keydown`/`scroll` zmienia pozę na `spi`, powrót na dowolną interakcję.
- [ ] **Step 2: Powitanie po przerwie:** przy montowaniu `Guide` na dashboardzie, jeśli `isReturnAfterBreak(readLastVisit(localStorage), Date.now())`, pokazać pozę `wita` przez 4 s, potem `writeLastVisit`. `localStorage` brany w try/catch.
- [ ] **Step 3: Reduced-motion:** żadnych keyframes ani crossfade (zmiana pozy twarda), pozy `spi` i `wita` nadal działają.
- [ ] **Step 4: Sprawdzić** `npm run typecheck && npm run lint && npm test`, ręcznie: kołysanie, klik, drzemka po 45 s (tymczasowo zmniejszyć `IDLE_MS` lokalnie, cofnąć), localStorage zablokowany w DevTools nie psuje strony.
- [ ] **Step 5: Commit** `git commit -m "Maskotka w ruchu: kołysanie, dotyk, drzemka, powitanie"`.

### Task 7: Reakcje w queście i liczniki

**Files:**
- Create: `src/components/count-up.tsx` (kliencki, `CountUp({ value, durationMs = 800 })`)
- Modify: `src/components/quest-flow.tsx` (inkrementować `hopKey` przy wyborze pewności i opcji)
- Modify: `src/components/check-panel.tsx`, `src/components/participant-shell.tsx` (użyć `CountUp` dla punktów)
- Modify: `src/app/globals.css` (`.streak-pulse`)

**Interfaces:**
- Produces: `CountUp({ value: number; durationMs?: number })` renderuje `<span className="tabular-nums">`; przy reduced-motion od razu pokazuje wartość końcową.

- [ ] **Step 1: Zaimplementować** `CountUp` (`requestAnimationFrame`, start od poprzedniej wartości lub 0 przy pierwszym renderze, sprzątanie przy odmontowaniu).
- [ ] **Step 2: Podpiąć** `hopKey` w `quest-flow.tsx` do Guide na kroku pewności (zmiana `confidence`) i po wyborze opcji (`choice`), `streak-pulse` na ikonie ognia w górnym pasku tylko gdy `streak.alive`.
- [ ] **Step 3: Sprawdzić** `npm run typecheck && npm run lint && npm test`, ręcznie: punkty odliczają w panelu i w pasku, 5-cyfrowa liczba nie łamie paska (Review Focus 4).
- [ ] **Step 4: Commit** `git commit -m "Reakcje maskotki na wybory, licznik punktów"`, `npm run build`, push gałęzi i prośba o sprawdzenie podglądu na telefonie. Merge po akceptacji.

---

## Etap 3: żywe tło (gałąź `wizualka-3-tlo`, od `main` po merge etapu 2)

### Task 8: Nastrój pory dnia i kontrast

**Files:**
- Create: `src/lib/mood.ts`
- Test: `test/mood.test.ts`

**Interfaces:**
- Produces:
  - `export type Mood = "poranek" | "poludnie" | "wieczor"`
  - `export function moodForHour(hour: number): Mood` (5 do 10 → `poranek`, 11 do 16 → `poludnie`, 17 do 23 oraz 0 do 4 → `wieczor`; wartość poza 0 do 23 normalizowana przez modulo 24)
  - `export const MOOD_COLORS: Record<Mood, { from: string; to: string }>` (`poludnie` = `#e4efff` → `#d3e4fb`; `poranek` cieplejszy, `wieczor` chłodniejszy, wszystkie jasne)
  - `export function contrastRatio(fg: string, bg: string): number` (WCAG 2.x, wejście `#rrggbb`)

- [ ] **Step 1: Napisać testy**: granice `moodForHour` (0, 4, 5, 10, 11, 16, 17, 23, 24 → `wieczor`, `poranek` dla 29), `contrastRatio("#000000", "#ffffff")` ≈ 21, `contrastRatio("#12263b", MOOD_COLORS[m].to)` oraz z `#55657a` (kolor `--muted`) ≥ 4,5 dla każdego nastroju i obu krańców gradientu.
- [ ] **Step 2: Uruchomić** `npx vitest run test/mood.test.ts`, porażka.
- [ ] **Step 3: Zaimplementować** moduł; jeśli `--muted` nie przechodzi na którymś nastroju, przyciemnić kolory tła (nie tekst) aż test przejdzie.
- [ ] **Step 4: Uruchomić** testy, zielone. Commit `git commit -m "Nastrój pory dnia i test kontrastu"`.

### Task 9: Żywe niebo w szkielecie

**Files:**
- Create: `src/components/sky.tsx` (kliencki: ustawia `data-mood` na własnym elemencie po montowaniu z `moodForHour(new Date().getHours())`)
- Modify: `src/components/participant-shell.tsx` (renderuje `<Sky />` za treścią)
- Modify: `src/app/globals.css` (klasy `.sky`, `.sky-shape`, keyframes `drift`, zmienne nastroju z `MOOD_COLORS`, wyłączone przy reduced-motion)

**Interfaces:**
- Consumes: `moodForHour`, `MOOD_COLORS` (Task 8).
- Produces: `Sky()` — `position: fixed; inset: 0; z-index: -1; pointer-events: none`, `aria-hidden`, domyślny HTML z serwera w nastroju `poludnie`, 2 do 3 kształtów animowanych wyłącznie `transform`/`opacity`.

- [ ] **Step 1: Zaimplementować** `Sky` i style; tło **tylko** wewnątrz `ParticipantShell` (nie zmieniać `body` ani `--background`, żeby reviewer i heatmapa zostały bez zmian).
- [ ] **Step 2: Sprawdzić** `npm run typecheck && npm run lint && npm test && npm run build`.
- [ ] **Step 3: Sprawdzić ręcznie:** `/`, `/card`, `/declarations` mają niebo; `/review`, `/heatmap`, `/quest/[id]` go nie mają (quest może mieć je tylko jeśli nie obniża czytelności: domyślnie bez); brak migotania nastroju po załadowaniu; reduced-motion bez dryfu; płynność na telefonie.
- [ ] **Step 4: Commit** `git commit -m "Żywe tło: błękitne niebo z dryfującymi kształtami"`, push gałęzi i prośba o sprawdzenie podglądu na telefonie. Merge po akceptacji.

---

## Po etapach

- Zaktualizować pamięć projektu (stan wizualki) po merge każdego etapu.
- Etap 4 (odznaki) poza tym planem, wymaga osobnej rozmowy.
