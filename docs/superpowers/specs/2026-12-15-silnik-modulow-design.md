# Silnik modułów (etap 5a)

## Po co
SSU Academy ma być platformą e-learningową Samorządu, a Matryca Kompetencji jest jednym z jej modułów. Ten etap daje drugi rodzaj treści: krótkie lekcje (regulamin, samorządność, liderstwo, życie studenckie), które superadmin dodaje bez programisty, a uczestnicy przechodzą w stylu Duolingo. Lekcje dokładają do tej samej serii, punktów i odznak, więc nawyk wracania rośnie, a nie rozdwaja się.

## Ustalone z właścicielem
- Moduły tworzy tylko superadmin (zaufana treść, bez kolejki zatwierdzania).
- Korzystają wszyscy z kontem Samorządu, niezależnie od Komisji.
- Lekcja to ciąg kroków: karta wiedzy, pytania z automatyczną oceną, w wybranych lekcjach scenariusze „co zrobisz, gdy…?".
- Serduszka (etap 4b) pasują tylko tutaj, nigdy do Matrycy. Nie wchodzą do 5a.
- Autorowanie: arkusz Google (wariant 1) plus ekran walidacji dla superadmina; edytor w aplikacji to osobny, późniejszy etap.

## Cele
- Superadmin dopisuje wiersze w arkuszu i po chwili lekcja działa.
- Błąd w treści nigdy nie psuje aplikacji: zła lekcja jest ukryta przed uczestnikami, a superadmin widzi, co poprawić.
- Silnik jest ogólny: nowy typ kroku to jeden wpis w rejestrze, nie przebudowa.

## Nie-cele i anty-cele
- Bez serduszek, rankingów i porównań między osobami.
- Bez układanki w 5a (rejestr typów ją przewiduje, dojdzie osobno).
- Bez edytora w aplikacji, kierowania modułów do Komisji, wymagań wstępnych między modułami.
- Bez zapisu każdej odpowiedzi: zapis tylko ukończenia lekcji (mało zapisów do Sheets).
- Anty-cel: lekcja nie może przypominać egzaminu. Błędna odpowiedź nic nie odbiera, pokazujemy wyjaśnienie.

## Moje decyzje (do poprawienia)
1. **Dane.** Trzy nowe zakładki: `Moduły` (id, tytuł, opis, kolejność, aktywny), `Lekcje` (id, moduł_id, kolejność, tytuł, minuty, aktywny), `Kroki` (lekcja_id, kolejność, typ, tytuł, treść, opcje, poprawna, wyjaśnienie).
2. **Typy kroków na start:** `KARTA` (sama treść), `WYBÓR` (jedna poprawna; `poprawna` = numer opcji od 1), `PRAWDA_FAŁSZ` (`poprawna` = PRAWDA lub FAŁSZ), `SCENARIUSZ` (opcje w formie `tekst::komentarz`, `poprawna` opcjonalna; po wyborze pokazujemy komentarz każdej opcji, bez „złej" odpowiedzi, gdy pole puste). Opcje rozdziela `|`, jak w Questach.
3. **Postęp.** Jedno zdarzenie `LESSON_DONE` (meta: `lessonId`, `firstTry` = liczba pytań zaliczonych za pierwszym razem, `questions`) za ukończenie lekcji. Punkty tylko za pierwsze ukończenie (15), powtórki bez zdarzenia. Postęp i odblokowania wynikają ze zdarzeń.
4. **Odblokowanie.** Lekcje w module po kolei (kolejna po ukończeniu poprzedniej), ukończone można powtarzać. Bez cooldownu dziennego (to reguła Matrycy).
5. **Ocena odpowiedzi po stronie klienta.** Klucze jadą do przeglądarki, żeby feedback był natychmiastowy. Dopuszczalne: audiencja zaufana, punkty tylko za ukończenie, brak rankingów. Serduszka (4b) przeniosą sprawdzanie na serwer.
6. **Dostęp.** Nowy wymóg `learner`: każde konto z domeny Samorządu (domenę pilnuje logowanie), niezależnie od tabeli Członkowie. Seria, punkty i odznaki działają dla każdego po e-mailu. Strona główna dla osób spoza tabeli nadal pokazuje „Nie widzę Cię na liście", ale z linkiem do modułów.
7. **Nawigacja.** Czwarta zakładka „Nauka" (`/learn`): lista modułów, Matryca przypięta jako pierwszy kafel (link do `/`). `/learn/[moduł]` to ścieżka lekcji, `/learn/[moduł]/[lekcja]` to odtwarzacz: jeden krok na ekranie, pasek postępu, „Sprawdź" i „Dalej", maskotka reaguje, ekran końcowy z punktami.
8. **Odznaki.** Dwie nowe platformowe: „Pierwsza lekcja" i „Moduł ukończony".
9. **Walidacja.** Czysta funkcja sprawdza treść (brakujące pola, zła liczba opcji, `poprawna` poza zakresem, nieznany typ, lekcja bez kroków, zdublowane id). Lekcja z błędem jest ukryta przed uczestnikami. Ekran `/admin/modules` (tylko superadmin) listuje moduły, lekcje, błędy i ostrzeżenia oraz podgląd lekcji bez zapisu postępu.
10. **Treść startowa.** Jeden moduł demonstracyjny z oznaczeniami `[PLACEHOLDER — ...]`, bez wymyślania regulaminu.

## Ryzyka
- Cache arkusza 15 s: zmiana treści pojawia się z opóźnieniem do kilkunastu sekund.
- Limit odczytów Sheets: dochodzą 3 zakładki na stronie modułów. Czytamy je równolegle, a odtwarzacz dostaje całą lekcję jednym ładowaniem.

## Co zostaje wykonawcy
Teksty komunikatów, wygląd ekranów w obrębie istniejącego stylu (Nunito, `.btn`, `.card`, maskotka), kolejność plików.
