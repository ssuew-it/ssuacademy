# Wizualka w stylu Duolingo: ruch maskotki, żywe tło, szkielet aplikacji

Data: 2026-12-14. Stan: do akceptacji.

## Po co

SSU Academy ma wciągać członków Komisji do codziennych questów z ciekawości, nie z przymusu (PRODUCT.md). Dziś ekrany uczestnika mają paletę, przyciski i ścieżkę w stylu Duolingo, ale są statyczne: maskotka Nastukan (tukan) to podmieniane pliki `.webp`, tło to płaski `#f5f7fb`, a układ nie przypomina aplikacji, którą użytkownicy znają. Cel: ekran uczestnika ma być od pierwszej sekundy znajomy (Jakob's Law), żywy i przyjazny.

## Cele

- Uczestnik rozpoznaje wzorce z Duolingo bez nauki: dolna nawigacja, górny pasek statusu, ścieżka questów, panel wyniku wysuwany od dołu.
- Maskotka jest ciągle w ruchu i reaguje na to, co robi użytkownik.
- Tło jest jasnym, błękitnym „niebem" z powoli dryfującymi kształtami (wariant C wybrany w makietach).
- Każdy etap wdrażamy osobno i nic nie psuje działającej produkcji.

## Nie-cele i anty-cele

- Nie przerysowujemy maskotki na warstwy (SVG/Lottie). To możliwy późniejszy etap, wymaga nowej grafiki.
- Nie zmieniamy logiki domenowej, arkusza ani autoryzacji.
- Żadnych rankingów, porównań między osobami lub Komisjami, zawstydzania za braki (zasady z PRODUCT.md).
- Ekrany reviewera (`/review`, `/review/[id]`) i heatmapa (`/heatmap`) zostają spokojne i bez animowanego tła. Zabawa tam, gdzie uczysz się, powaga tam, gdzie oceniasz.
- Anty-cel: efekt ma nie przeszkadzać w zadaniu. Ruch nie może rozpraszać przy pisaniu odpowiedzi ani obniżać czytelności.
- Brak trybu ciemnego (jego dziś nie ma).

## Ograniczenia

- `prefers-reduced-motion` respektowane wszędzie: bez dryfu, bez kołysania, bez konfetti.
- WCAG 2.1 AA, kontrast tekstu min. 4,5:1 także na gradiencie tła, cele dotyku min. 44 px, pełna obsługa klawiaturą, stan nigdy tylko kolorem.
- Telefon jako pierwszy ekran (max-w-md).
- Bez nowych zależności (żadnego framer-motion): CSS keyframes i małe komponenty klienckie.
- Next.js w tym repo ma zmiany względem wiedzy ogólnej: przed pisaniem kodu czytać `node_modules/next/dist/docs/` (AGENTS.md).
- Maskotka to 6 póz `.webp` w `public/mascot` (`wita`, `mysli`, `swietuje`, `wspiera`, `spi`, `olsnienie`), generowanych `npm run mascot`.

## Podejścia (rozważone)

1. Najpierw ruch na istniejącym układzie. Szybki efekt, ale aplikacja nadal nie wygląda znajomo.
2. Najpierw szkielet Duolingo. Największy refaktor, długo bez efektu.
3. **Etapami od szkieletu do ruchu. Wybrane przez użytkownika.** Każdy etap jest osobnym, wdrażalnym kawałkiem.

Maskotka: wybrano wariant A, animacje CSS na obecnych pozach (nie wariant B, warstwowy SVG).

## Projekt

### Etap 1: szkielet uczestnika

- Wspólny układ dla ekranów uczestnika (`/`, `/quest/[id]` poza nawigacją, `/card`, `/declarations`): górny pasek statusu (seria, punkty, mały pasek postępu) i dolna nawigacja z trzema zakładkami: **Questy** (`/`), **Karta** (`/card`), **Umiem** (`/declarations`). Zakładka aktywna ma wyraźny stan i etykietę, nie sam kolor.
- Ścieżka questów jako fala węzłów (naprzemiennie lewo-prawo), zachowuje obecne stany: zrobiony, do zrobienia (puls), zablokowany, oddany/czeka na ocenę. Stan nadal opisany tekstem.
- Quest (`/quest/[id]`) jest pełnoekranowy: bez dolnej nawigacji, z ✕ i paskiem kroków u góry (to już jest).
- Panel „Sprawdź" wysuwany od dołu po oddaniu odpowiedzi/pewności: zielony przy sukcesie, neutralny przy oczekiwaniu na ocenę rubryką. Zawiera punkty i przycisk dalej. Nigdy nie pokazuje „błędnej" odpowiedzi czerwienią w sensie oceny osoby (zawstydzanie), czerwień tylko dla błędów walidacji.
- Reviewer i heatmapa zostają poza tą nawigacją; link „Przejdź do oceniania" zostaje jak jest.

### Etap 2: maskotka w ruchu

- Komponent `Mascot` dostaje warstwę ruchu (CSS):
  - spoczynek: powolne „oddychanie" i kołysanie (około 3 s),
  - po dotknięciu/kliknięciu maskotki: podskok z lekkim rozciągnięciem i ściśnięciem,
  - po wyborze odpowiedzi w queście: krótki podskok,
  - po oddaniu questa: taniec (`swietuje`) i konfetti,
  - po dłuższej bezczynności na ekranie: zmiana pozy na `spi` (z płynnym przejściem), powrót na dotyk,
  - po powrocie po przerwie: poza `wita`.
- Przejścia póz robimy płynnie (crossfade), nie twardą podmianą.
- Licznik punktów odliczający w górę i ogień serii „pulsujący" przy podniesieniu serii.
- Wszystkie ruchy wyłączane przez `prefers-reduced-motion`. Maskotka pozostaje wtedy statyczna, dymek i teksty bez zmian.

### Etap 3: żywe tło

- Tło ekranów uczestnika: łagodny pionowy gradient „niebo" (jasny błękit, odcienie z wariantu C) + 2 do 3 dryfujących kształtów (chmury/bąbelki) w CSS, `position: fixed`, `pointer-events: none`, `aria-hidden`.
- Nastrój zależny od pory dnia (np. poranek cieplejszy, wieczór chłodniejszy) jako delikatna zmiana odcienia, bez zmiany kontrastu tekstu poniżej AA.
- Wydajność: tylko `transform`/`opacity`, bez filtrów blur na dużych obszarach; wyłączane przy reduced-motion.
- Tokeny kolorów (`--background` i pochodne) zmieniane tylko na ścieżce uczestnika, reviewer i heatmapa zachowują obecne tło.

### Etap 4: odznaki i kamienie milowe

- Odznaki za: pierwszy quest, seria 3/7 dni, ukończenie Komisji, pierwsza ocena. Pokazywane na karcie i krótko po zdobyciu (maskotka + pop-in).
- Zakres i dokładna lista do ustalenia po etapach 1 do 3, bo wymaga decyzji produktowej i być może nowych danych w arkuszu.

### Dokumentacja

- Poprawka w `PRODUCT.md`: Nastukan to tukan, nie sowa. Zapisanie zasad ruchu (reduced-motion, spokój w ocenianiu).

## Decyzje użytkownika

- Podejście 3 (etapami od szkieletu do ruchu).
- Maskotka: animacje CSS na obecnych pozach (wariant A).
- Tło: wariant C, błękitne niebo.
- Wcześniej zatwierdzony kierunek (pamięć projektu): zabawnie dla uczestnika, spokojnie dla reviewera i heatmapy, brak rankingów, priorytet: dashboard + quest, reviewer + heatmapa.

## Ustalenia z przeglądu (odpowiedzi z kodu i moje decyzje)

Z kodu:
- Strony `/`, `/card`, `/declarations`, `/heatmap`, `/review` to dziś osobne pliki `page.tsx` bez grup tras. Wspólny szkielet uczestnika wymaga nowej grupy tras (np. `(uczestnik)`) z własnym `layout.tsx`. `/quest/[id]`, `/review`, `/heatmap` zostają poza nią.
- Seria i punkty już istnieją: `getDashboard` zwraca `streak`, `points` i postęp (`src/lib/services/participant.ts`), liczone z istniejących zdarzeń. Żadnych zmian domeny ani arkusza. Dane do górnego paska trzeba tylko udostępnić także na `/card` i `/declarations` (jedno pobranie w layoucie albo przekazanie z każdej strony: wybór budowniczego).
- Quest ma jedno oddanie na końcu (krok pewności, potem odpowiedź). Nie ma oceny po każdym kroku. Panel „Sprawdź" zastępuje obecny ekran „Quest oddany!" po `submitQuestAction`, a nie pojawia się po krokach pośrednich.
- Punkty znane są w chwili oddania (`pointsEarned` = pewność + oddanie). Dla RUBRYKI panel pokazuje te punkty i komunikat „czeka na ocenę" w neutralnym kolorze, bez żadnego wyniku oceny.

Moje decyzje:
- Etap 4 (odznaki) jest poza planem implementacji. Plan kończy się na etapie 3, etap 4 wymaga osobnej rozmowy (definicje odznak, dane).
- Każdy etap na osobnej gałęzi z podglądem Vercel (preview), sprawdzenie na telefonie, potem merge do `main`. Bez flag funkcji. Etap 3 (tło) jest niezależny od 1 i 2, ale kolejność zostaje taka, jak w dokumencie.
- Bezczynność: poza `spi` po ok. 45 s bez interakcji; „powrót po przerwie": ponad 12 h od ostatniej wizyty (`localStorage`, z obsługą błędu). Wartości do korekty po teście na telefonie.
- Nastrój tła od pory dnia ustawiany po stronie klienta po zamontowaniu (bez niezgodności hydracji i bez zależności od cache); domyślny odcień „południe" w HTML z serwera.

## Zostawione budowniczemu

- Dokładne czasy i easingi animacji, rozmiary kształtów w tle, ikony zakładek (SVG zamiast emoji z makiety).
- Podział na pliki (np. wspólny `ParticipantShell`) i sposób osadzenia w App Routerze.
- Wykrywanie bezczynności i „powrotu po przerwie" (czas, zapamiętanie w `sessionStorage`).
- Czy panel „Sprawdź" jest osobnym komponentem czy rozszerzeniem `quest-flow`.
- Testy wizualne/ręczne: sprawdzenie na telefonie (otwarty punkt z pamięci: quest, review, heatmapa, logowanie).
