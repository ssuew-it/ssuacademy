# Etap 4a: odznaki i zdobywane zamrożenie serii

Data: 2026-12-15. Stan: do akceptacji.

## Po co

SSU Academy ma docelowo być platformą e-learningową, a Matryca Kompetencji SSUEW (Skill Matrix) jest tylko jej fragmentem, dziś największym. Cel tego etapu: wzmocnić **codzienny nawyk** wracania na platformę. Nawyk działa przez powroty, więc system ma nagradzać powrót, a nie karać za przerwę. Mechanizm musi być ogólny (nie zna nazw Komisji), żeby kolejne moduły dostały odznaki bez przebudowy.

## Cele

- Odznaki trwałe, za nawyk i kamienie milowe, widoczne na karcie rozwoju i jako krótki pop-in z maskotką po zdobyciu.
- Zamrożenie serii jest nagrodą do zdobycia i zużycia, zamiast dzisiejszego darmowego, automatycznego.
- Silnik odznak ogólny: definicje to dane, reguły to funkcje nad zdarzeniami.
- Seria i odznaki liczone z istniejących zdarzeń (tabela `Zdarzenia`), działają wstecz na dane z pilota.

## Nie-cele i anty-cele

- Serduszka (energia ubywająca po złych odpowiedziach) to osobny **etap 4b**, tylko dla przyszłych modułów z autoocenianiem. **Matryca Kompetencji nigdy nie zabiera serduszek** (decyzja właściciela; tryb RUBRYKA nie ma "złej odpowiedzi").
- Żadnych rankingów, porównań osób lub Komisji, publicznych list zdobywców (PRODUCT.md).
- Zerwana seria nie zawstydza: brak komunikatów o stracie, brak liczników "brakuje Ci...". Odznaki nigdy nie są odbierane.
- Nie zmieniamy punktów, ocen ani autoryzacji. Nie projektujemy własnej grafiki odznak (ikony SVG).

## Ograniczenia

- `prefers-reduced-motion`: pop-in bez animacji, statyczna maskotka.
- WCAG 2.1 AA: stan odznaki opisany tekstem (nie samym kolorem/szarością), cele dotyku min. 44 px, klawiatura.
- Telefon jako pierwszy ekran (max-w-md), bez nowych zależności.
- Next.js w tym repo ma zmiany względem wiedzy ogólnej: przed kodem czytać `node_modules/next/dist/docs/` (AGENTS.md).
- Magazyn to Google Sheets (wolne zapisy, limity): na ścieżce odczytu żadnych zapisów.
- Dane osobowe w nowej zakładce podlegają retencji (`scripts/retention-report.ts`, runbook).

## Podejścia

- **A. Wszystko wyliczane, bez zapisu.** Zero zmian arkusza, ale "pokazano pop-in" tylko w `localStorage` (per urządzenie).
- **B. Pełna księga w arkuszu.** Trwałe i audytowalne, ale wolne zapisy, ryzyko podwójnego przyznania, brak działania wstecz po zmianie reguł.
- **C. Hybryda. Wybrane przez właściciela.** Odznaki i zapas zamrożeń wyliczane z `Zdarzenia`, w arkuszu tylko zapis "odznakę pokazano".

## Projekt

### Zamrożenie serii (reguły ustalone z właścicielem; szczegóły to moje założenia)

- Zdobywasz 1 zamrożenie za każde pełne 7 dni serii (dzień 7, 14, 21...). Zapas max 2.
- Zużywa się samo przy opuszczeniu dokładnie jednego dnia. Dzień zamrożony liczy się do długości serii (jak dziś), ale nie jest aktywnością.
- Bez zapasu, albo po przerwie dłuższej niż jeden dzień, seria wraca na zero. Odznaki zostają.
- Dzisiejsze darmowe zamrożenie w `computeStreak` znika.
- Moje założenie: zapas nie przepada przy zerwaniu serii (jest nagrodą, jak odznaka).

### Odznaki (silnik ogólny)

Definicja = `{ id, nazwa, opis (podpowiedź "jak zdobyć"), ikona, zakres: "platforma" | "matryca", reguła(kontekst) }`. Kontekst: zdarzenia osoby, rekord najdłuższej serii, liczba ocenionych prac, ukończone Komisje.

Platforma:
- *Pierwszy krok*: pierwsze zdarzenie typu `SUBMIT`.
- *Seria 3, 7, 14, 30, 60, 90, 120, 180 dni*: najdłuższa seria kiedykolwiek ≥ próg (trwałe mimo późniejszego zerwania).
- *Powrót*: aktywność po co najmniej 3 dniach bez aktywności. To jedyna reakcja systemu na przerwę, i pozytywna.

Matryca:
- *Pierwsza ocena*: reviewer ocenił Twoją pracę.
- *Komisja ukończona*: wszystkie questy Komisji oddane.

### Wyliczanie serii z historią

Nowa czysta funkcja przechodzi dni aktywności chronologicznie: długość serii, zapas zamrożeń, najdłuższa seria, daty "powrotów". `computeStreak` zostaje fasadą zwracającą dotychczasowy kształt `StreakResult` plus `freezes` (zapas), żeby nie łamać ekranów.

### Zapis "pokazano"

Nowa zakładka `Odznaki`: `email`, `badge_id`, `shown_at`. Dopisywana tylko akcją serwerową po zamknięciu pop-inu (idempotentna: nie dopisuje, jeśli wiersz istnieje). Odznaka "nowa" = zdobyta (wyliczona) i bez wiersza. Po wdrożeniu istniejące odznaki pokażą się jako jeden zbiorczy pop-in ("Masz już N odznak"), potem pojedynczo.

### Ekrany

- Karta (`/card`): sekcja "Odznaki" z licznikiem "N z M", zdobyte w kolorze z tekstem "Zdobyta", niezdobyte jako sylwetki z podpowiedzią (bez licznika braków).
- Pop-in po zdobyciu: maskotka `swietuje`, nazwa odznaki, przycisk "Super". Na ekranie `CheckPanel`/dashboardzie po oddaniu questa, gdy są nowe odznaki.
- Górny pasek: obok serii liczba zamrożeń z etykietą tekstową ("Zamrożenia: 1").
- Maskotka komentuje zużycie zamrożenia ("Zamroziłem Ci serię, jesteś na bieżąco").

## Decyzje właściciela

- Odznaki i zamrożenie dla nawyku; zamrożenie jako zdobywany przedmiot.
- Serduszka osobno (4b), nie w Matrycy.
- Podejście C. Progi serii: 3, 7, 14, 30, 60, 90, 120, 180 dni.
- Rytm zamrożeń (co 7 dni, max 2) przedstawiony i niezakwestionowany (przyjęty domyślnie).

## Zostawione budowniczemu

- Dokładne ikony, kolory i teksty podpowiedzi odznak, kopia tekstów po polsku.
- Struktura plików (np. `src/lib/domain/badges.ts`, `streak.ts`), kształt akcji serwerowej.
- Kolejność i limit pop-inów w jednej wizycie.
- Dodanie zakładki `Odznaki` w `schema.ts` i `scripts/setup-sheet.ts` oraz w retencji.
- Testy jednostkowe czystych funkcji (seria z zamrożeniami, progi, powrót) przed implementacją.

## Krok poza kodem (wymaga zgody)

Zakładkę `Odznaki` trzeba utworzyć w produkcyjnym arkuszu (setup-sheet) przed wdrożeniem na `main`. To zmiana na produkcji, więc robimy ją dopiero po Twoim "tak".
