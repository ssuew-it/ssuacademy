# SPEC — Matryca Kompetencji SSUEW („Skill Matrix 2.0")

**Wersja:** v0.1 · **Data:** 2026-12-11
**Właściciel:** Mikołaj Radliński — Wiceprzewodniczący ds. Strategii i Działań Operacyjnych SSUEW (superadmin systemu)
**Odbiorca:** Claude Code (agent implementujący)
**Język pracy:** polski (rozmowa, dokumentacja, teksty w UI). Identyfikatory w kodzie: angielski.

Oznaczenia w tym pliku:
- **[ZATWIERDZONE]**: decyzja Mikołaja, nie zmieniaj bez pytania.
- **[PROPOZYCJA]**: moja propozycja, do akceptacji.
- **[DO USTALENIA]**: brak danych, zapytaj człowieka. Nie zgaduj.

---

## 0. Instrukcja dla agenta (przeczytaj najpierw)

1. **Pierwsze zadanie to PLAN, nie kod.** Przeczytaj cały plik, potem przedstaw: (a) architekturę i strukturę projektu `clasp`, (b) podział na fazy z kryteriami ukończenia, (c) listę pytań z sekcji 14 plus własne, (d) ryzyka. Czekaj na akceptację planu, zanim napiszesz kod.
2. **Nie wymyślaj zasad merytorycznych.** Dotyczy to finansów, DiJK, administracji, RODO i Regulaminu. Klucze odpowiedzi i treści pytań wiedzowych dostarcza człowiek (Członek Zarządu danej Komisji). W prototypach używaj wyraźnie oznaczonych placeholderów (`[PLACEHOLDER — klucz od Członka Zarządu]`), nigdy zmyślonych przepisów.
3. **Nie dokładaj narzędzi spoza Google** (patrz sekcja 6). Jeśli coś wydaje Ci się niemożliwe w GAS, zgłoś to jako problem z alternatywami, a nie po cichu zmieniaj stack.
4. **Test następcy** jest nadrzędnym filtrem decyzji: czy system działa i da się go utrzymać po odejściu obecnych osób, bez wiedzy w głowie jednego człowieka?
5. Wszystkie dostępy w kodzie przechodzą przez jedną bramkę `authorize()` (sekcja 12).

---

## 1. Kontekst organizacyjny

- **SSUEW** (Samorząd Studentów Uniwersytetu Ekonomicznego we Wrocławiu) działa przez Zarząd i **6 Komisji**: Administracji, Kontaktów Zewnętrznych (KZ), Dydaktyki i Jakości Kształcenia (DiJK), Human Resources (HR), Finansów, Promocji.
- **Członek Zarządu ds. X jest jednocześnie Przewodniczącym Komisji X.** To ta sama osoba. [ZATWIERDZONE]
- Ludzie w Komisjach to **Działacze** (stali członkowie) i **świeżaki** (osoby z rekrutacji na okresie próbnym).
- Mikołaj jako Wiceprzewodniczący ds. Strategii i Działań Operacyjnych buduje infrastrukturę instytucjonalną (rejestry, strategie, systemy webowe). Jego filozofia: struktura wymusza dobre zachowanie lepiej niż edukacja kultury. Każdy system oceniany jest **testem następcy**: „czy to działa beze mnie?".
- Istniejące systemy w tym ekosystemie (kontekst, nie zakres): CRA/CRED (rejestry administracyjne, Google Apps Script plus Next.js), strona `samorzad.ue.wroc.pl` (Next.js, Neo, GAS, Vercel), **Strefa Działacza** (część strony dla członków), Dysk Współdzielony „KOMISJE SAMORZĄDU STUDENTÓW" (baza wiedzy dla Działaczy), Trello „1. TASKI".
- **SSUEW nie ma osobowości prawnej.** Administratorem danych jest UEW. Podstawa przetwarzania w kontekstach samorządowych: art. 6 ust. 1 lit. e RODO. IOD UEW: iod@ue.wroc.pl.
- Wyniki pracy tego projektu mają działać w semestrze letnim 2026/27. **Pilot: styczeń 2027** [PROPOZYCJA]. **Pełny start: początek semestru letniego** [PROPOZYCJA].

### Osoby (reviewerzy = Członkowie Zarządu)

| Komisja | Członek Zarządu / reviewer |
|---|---|
| Promocji | Alicja Rózik |
| Kontaktów Zewnętrznych | Zuzanna Bąk |
| DiJK | Martyna Staniszewska |
| HR | Lenka |
| Finansów | Katarzyna Krzepkowska |
| Administracji | Martyna Porębska |

Mikołaj jest superadminem. Lista adresów e-mail w domenie `@samorzad.ue.wroc.pl` pochodzi z tabeli `Członkowie` (sekcja 8), nie z kodu.

---

## 2. Stan obecny (as-is)

- Raz na semestr Mikołaj (jesienią 2026 tego nie wysłał) rozsyła **Google Forms per Komisja** w dwóch wariantach: dla **Działaczy** i dla **świeżaków**. Uczestnicy samodzielnie oceniają swoje umiejętności w skali 1–5.
- Na Dysku istnieje folder główny `1ljiPKYYdYiBClxGpy1D57itrMUuMaUI-` z dwoma podfolderami: `DZIAŁACZE` i `ŚWIEŻAKI`. W każdym z nich 6 folderów Komisji: PROMOCJA, KZ, HR, DIJK, FINANSE, ADMINISTRACJA. W folderach Komisji: formularz (wiosna i jesień), arkusz „(Odpowiedzi)" i arkusz **PODSUMOWANIE** z dwiema zakładkami analiz: „ANALIZA OGÓLNA" i „ANALIZA OSOBOWO-OBSZAROWA".
- **Konektor Dysku nie widzi tych plików** (należą do innego konta, są tylko udostępnione). Mikołaj musi je udostępnić agentowi albo wyeksportować kompetencje do pliku (patrz sekcja 14).
- Przykład (jedyny dotąd przeczytany): formularz **„SKILL MATRIX - Promocja (jesień) - świeżaki"**, id `1MvWbLSWsrzZMYvSlYzKYHsvPsE4XW6Xq-pKYigbHVVI`, arkusz PODSUMOWANIE ŚWIEŻAKI - PROMOCJA, id `1Gr10yU1oy9wYdm-eJMTT9Z_Cos6sPaDET1fS5GIcLhQ`.
  - Obowiązkowy adres e-mail, 14 pozycji w skali 1–5, ton: „to nie jest sprawdzian".
  - 14 pozycji Promocji: pisanie treści promocyjnych; SEO; hashtagi; Canva; programy specjalistyczne (Adobe: Illustrator, Photoshop itd.); materiały do druku; projektowanie stron; logo i identyfikacja wizualna; zdjęcia (robienie i obróbka); wideo (tworzenie i edycja); reelsy/tiktoki; zarządzanie platformami SM; strategia i planowanie publikacji SM; płatne kampanie; Meta Business Suite.
  - Formularze innych Komisji zostały jedynie zlokalizowane, ich treści nie czytano.

### Dlaczego to nie działa (diagnoza)

1. Samoocena jest niemiarodajna (ludzie nie wiedzą, czego nie wiedzą, albo zawyżają).
2. Respondent niczego nie dostaje w zamian, więc wypełnia na odczep, a frekwencja jest niska.
3. Wynik nie uruchamia konkretnych szkoleń.

---

## 3. Cele i nie-cele

**Cele**
- Zmierzyć kompetencje przez **praktyczne zadania (questy)** zamiast przez deklaracje, a deklaracje zostawić tam, gdzie testowanie jest niepraktyczne.
- Dać uczestnikowi **kartę rozwoju** (feedback, którego dotąd nie dostawał) i rekomendacje materiałów z Dysku.
- Dać każdej Komisji **heatmapę kompetencji** do planowania szkoleń.
- Uruchomić system **bez zbyt dużego wyjścia poza narzędzia Google** (test następcy).
- Może to być to początkowa perspektywa na **platformy e-learningowej Samorządu** - w stylu e-portalu. 

**Nie-cele**
- To **nie jest egzamin ani rekrutacja.** Wynik nie wpływa na członkostwo. Komunikat w UI musi to mówić wprost. [ZATWIERDZONE]
- Nie porównujemy wyników **między Komisjami**. Tryb oceny jest wewnątrz Komisji (oceniający jest wzorcem).
- Nie budujemy czegoś ogólnego.

---

## 4. Koncept

Trzy elementy plus nagroda:

1. **Questy Komisji.** 3–5 praktycznych zadań ze świata danej Komisji, każde ≤ 15 min. Łącznie ≤ 40 min na osobę, rozłożone na ~1 tydzień.
2. **Kalibracja pewności.** Przed każdym questem pytanie „na ile pewnie zrobisz to dobrze? (1–5)". Po ocenie liczymy lukę między pewnością a wynikiem (ślepe plamy). Zastępuje to klasyczną samoocenę.
3. **Deklaracje doświadczenia** dla kompetencji, których nie da się przetestować w 15 min (skala: NIGDY / PRÓBOWAŁEM(AM) / ROBIĘ REGULARNIE) plus flaga „chcę się w tym rozwijać" (to zachowujemy ze starego formularza).
4. **Dopitka wiedzy ogólnej:** 4–5 pytań na końcu, punktowane automatycznie. Mniej ważne, zajmuje ≤ 5 min. [ZATWIERDZONE]
5. **Nagroda:** po ukończeniu uczestnik widzi **kartę rozwoju**: wyniki per kompetencja, lukę pewności, przykłady dobrych prac i 2–3 rekomendowane materiały z Dysku Współdzielonego.
6. **BURZA MÓZGÓW** - warto pomyśleć jeszcze nad innymi psychologicznymi chwytami, które ich "wynagrodzą" za ten Skill Matrix!

### Dwa tryby oceniania [ZATWIERDZONE]

| Tryb | Gdzie | Jak |
|---|---|---|
| **KLUCZ** | Finanse, DiJK, Administracja (zadania obiektywne) | Automatyczne punktowanie według klucza dostarczonego przez Członka Zarządu. Zadania otwarte oceniane **checklistą** obiektywnych elementów. |
| **RUBRYKA** | Promocja, HR, KZ (zadania uznaniowe) | Ocena przez reviewera według **rubryki z opisanymi poziomami**. **Nie ma wzorcowego rozwiązania.** Po oddaniu uczestnik widzi 1–2 przykłady dobrych prac („przykłady, nie wzór") i ocenia się ponownie według rubryki (samoocena po). |

Zasady ograniczające uznaniowość w trybie RUBRYKA:
- Skala **trzystopniowa** (1 = początkujący, 2 = samodzielny, 3 = mocny) z **opisem każdego poziomu** per kryterium.
- **Ocena anonimowa**: reviewer widzi tylko ID zgłoszenia. Nazwiska odsłaniają się dopiero po zapisaniu oceny całej partii.
- Wartości agregowane i pokazywane w heatmapie osobno dla warstwy **Zmierzone** i **Zadeklarowane**; nie mieszamy ich bez oznaczenia.

---

## 5. Decyzje

**Zatwierdzone przez Mikołaja**
- Widoczność wyników indywidualnych: uczestnik, jego Członek Zarządu (= Przewodniczący Komisji) i superadmin. Nikt inny.
- Udział **obowiązkowy dla wszystkich** (Działacze i świeżaki).
- Backend najlepiej wyłącznie w ekosystemie Google (GAS), patrz sekcja 6.
- Wiedza ogólna jako dopitka.
- Dwa tryby oceniania (klucz / rubryka), jak wyżej.
- Pilot na jednej Komisji, potem rozszerzenie.

**Propozycje (do akceptacji)**
- Te same questy dla Działaczy i świeżaków, wyniki raportowane osobno według ścieżki.
- Pilot: Promocja (styczeń 2027), potem HR i KZ (ten sam tryb RUBRYKA), potem Finanse, DiJK, Administracja (tryb KLUCZ).
- Retencja wyników: do końca kadencji, potem usunięcie lub anonimizacja.

---

## 6. Ograniczenia techniczne [ZATWIERDZONE]

- **Backend: Google Apps Script.** Dane w **Google Sheets**, pliki na **Google Drive**, powiadomienia przez **Gmail** (`GmailApp`), przypomnienia przez **triggery czasowe**. **Bez Supabase, Firebase, Vercel Functions ani innego zewnętrznego backendu.**
- **UI serwowany przez GAS** (`HtmlService`, web app). Strefa Działacza tylko linkuje do aplikacji. Osadzenie w iframe to opcja na później (znany problem wielu kont Google, `/u/0`).
- **Wdrożenie web app:** „Execute as: me", dostęp „Anyone within domain". E-mail użytkownika z `Session.getActiveUser().getEmail()`.
- **Własność:** skrypt, arkusze i foldery muszą należeć do **konta instytucjonalnego** Samorządu, nie do osobistego konta Mikołaja [DO USTALENIA: które konto]. Inaczej test następcy pada.
- **Kod i wersje:** `clasp` plus repo GitHub w organizacji `ssuew-it` [PROPOZYCJA nazwa: `ssuew-matryca`], z README zawierającym instrukcję przekazania systemu następcy.
- **Limity:** wykonanie ≤ 6 min, przesyłanie plików przez `google.script.run` realnie do kilku MB (duże pliki/wideo oddawane jako **link do Dysku**), zapisy do Sheets pod `LockService`. Skala: ~100–200 osób na semestr.
- **Dostęp wymuszany w kodzie**, bo nie ma RLS. Wszystkie funkcje serwerowe wywoływane przez `google.script.run` przechodzą przez `authorize()`. Dane nigdy nie wracają do klienta bez filtru po roli.
- **Prywatność/RODO:** przed startem quest-flow wyświetla krótką klauzulę informacyjną i komunikat „to nie jest egzamin". Nie zbieramy więcej danych, niż potrzeba. Nowy podmiot przetwarzający nie jest dokładany, bo Google Workspace jest już procesorem UEW.
- **UI:** język polski, prosty, szybki, działa na telefonie (większość będzie wypełniać z telefonu).

- **TO JEST KONCEPT** --> nie chcę zbytnio wychodzić poza ekosystem Google, ale jest Firestore; jest Google Cloud jest wiele alternatyw, które mogą pomóc w funkcjonalności i wizualnym przedstawieniu tego w sposób atrakcyjny! Dlatego najbardziej z tym UI nie sugeruj się dosłownie zaleceniem wyżej!
---

## 7. Role i widoczność

| Rola | Kto | Widzi / może |
|---|---|---|
| `uczestnik` | każda osoba z tabeli `Członkowie` | Swoje questy, swoje zgłoszenia i wyniki, swoją kartę rozwoju. |
| `reviewer` | Członek Zarządu danej Komisji | Kolejkę ocen swojej Komisji (anonimowo), wyniki imienne swojej Komisji po zapisaniu ocen, heatmapę swojej Komisji, edycję rubryk i questów swojej Komisji. |
| `superadmin` | Mikołaj (lista w `Konfiguracja`, edytowalna, bo rola wiąże się z funkcją, nie osobą) | Wszystko, plus import członków, konfiguracja semestru, logi. |

Jedna osoba może mieć rolę `uczestnik` i `reviewer` jednocześnie.

---

## 8. Model danych (zakładki arkusza)

| Zakładka | Kolumny (kluczowe) |
|---|---|
| `Członkowie` | email (PK), imię_nazwisko, komisja, rola, ścieżka (`DZIAŁACZ`/`ŚWIEŻAK`), semestr_dołączenia, aktywny |
| `Konfiguracja` | semestr, deadline, superadmini (lista e-maili), root_folder_id, wersja_klauzuli |
| `Kompetencje` | id, komisja, klaster, nazwa, metoda (`QUEST`/`DEKLARACJA`), uwagi |
| `Questy` | id, komisja, kolejność, tytuł, polecenie (markdown), typ_odpowiedzi (`TEKST`/`PLIK`/`LINK`/`WYBÓR`/`SORTOWANIE`/`ARKUSZ`), czas_min, tryb_oceny (`KLUCZ`/`RUBRYKA`/`CHECKLISTA`), kompetencje_ids, aktywny |
| `Rubryki` | quest_id, kryterium_id, kryterium, poziom (1–3), opis_poziomu, waga |
| `Klucze` | quest_id, pozycja, poprawna_odpowiedź, punkty |
| `Przykłady` | quest_id, opis, link/file_id (prace do pokazania po oddaniu; „przykłady, nie wzór") |
| `BankWiedzy` | id, pytanie, opcje, poprawna, źródło (np. paragraf Regulaminu), tag |
| `Zgłoszenia` | id (losowy UUID, anonimowy), email, quest_id, semestr, pewność_przed (1–5), odpowiedź lub file_id/link, samoocena_po (1–3), status (`DRAFT`/`SUBMITTED`/`AUTO_SCORED`/`AWAITING_REVIEW`/`REVIEWED`), submitted_at |
| `Oceny` | zgłoszenie_id, reviewer_email, kryterium_id, poziom (1–3), komentarz, ocena_at; dla trybu klucz: wynik_auto |
| `Deklaracje` | email, kompetencja_id, doświadczenie (`NIGDY`/`PRÓBOWAŁEM`/`REGULARNIE`), chce_rozwijać (bool), semestr |
| `WynikiKompetencji` | email, kompetencja_id, poziom (0–3), źródło (`ZMIERZONE`/`ZADEKLAROWANE`), pewność_śr, luka, semestr (**tabela pochodna**, przeliczana przez funkcję) |
| `Log` | timestamp, email, akcja, obiekt |

Zasada agregacji [PROPOZYCJA]: poziom kompetencji (`ZMIERZONE`) = zaokrąglona średnia poziomów kryteriów z questów mapowanych na tę kompetencję. `ZADEKLAROWANE` mapuje NIGDY=0, PRÓBOWAŁEM=1, REGULARNIE=2 i nigdy nie jest sumowane ze zmierzonym.

---

## 9. Przepływy

**Uczestnik:** logowanie Google → system rozpoznaje Komisję i rolę → ekran powitalny (klauzula, „to nie egzamin", szacowany czas) → lista questów z postępem → quest: pewność przed → polecenie → odpowiedź (tekst/plik/link/wybór) → wysłanie → (tryb KLUCZ) natychmiastowy wynik; (tryb RUBRYKA) status „czeka na ocenę" → po ocenie: przykłady dobrych prac, samoocena po według rubryki → deklaracje doświadczenia → dopitka wiedzy → **karta rozwoju** (radar/lista kompetencji, luka pewności, rekomendowane materiały).

**Reviewer:** kolejka anonimowych zgłoszeń swojej Komisji → ocena kryterium po kryterium według opisanych poziomów (+ komentarz opcjonalny) → po zapisaniu partii odsłonięcie autorów → heatmapa Komisji (osoba × kompetencja, warstwy Zmierzone/Zadeklarowane) → lista „kto potrzebuje czego" jako wejście do planu szkoleń.

**Superadmin:** import/aktualizacja `Członkowie` (z istniejącej listy), konfiguracja semestru i deadline'u, podgląd statusów ukończenia per Komisja, wysyłka przypomnień, eksport wyników.

**Przypomnienia:** trigger czasowy; osoby bez ukończenia dostają maila przy T-7, T-3, T-1 dni od deadline'u [PROPOZYCJA]. Reviewer dostaje przypomnienie o nieocenionych zgłoszeniach po 5 dniach.

---

## 10. Dopitka wiedzy ogólnej (wspólna dla wszystkich Komisji)

4–5 pytań losowanych z `BankWiedzy`, punktowane automatycznie, tematy: struktura Samorządu i podział ról (źródło: Regulamin Samorządu, **Uchwała nr 45/2024-25 RUSS**, w którym Zarząd to Przewodniczący plus Członkowie ds. Filii, Promocji, Finansów, Administracji, DiJK, HR i KZ), podstawy RODO w pracy Samorządu, obieg zadań (Trello), gdzie szukać materiałów (Dysk Współdzielony). **Treść i klucz dostarcza Mikołaj**; agent nie pisze pytań z pamięci o przepisach.

---

## 11. Specyfikacje Komisji

Każda Komisja ma: reviewera, tryb oceny, kompetencje, questy, schemat oceny, ryzyka. Wszystkie questy w jednej Komisji ≤ 40 min łącznie. Liczba i treść questów to [PROPOZYCJA] do akceptacji przez reviewera.

### 11.1 Promocja (PILOT)

- **Reviewer:** Ala R. · **Tryb:** RUBRYKA
- **Kompetencje [ZNANE ze starego formularza]:** 14 pozycji z sekcji 2. Klasteryzacja [PROPOZYCJA]:

| Klaster | Kompetencje | Metoda |
|---|---|---|
| Treści | pisanie treści promocyjnych; SEO; hashtagi | QUEST |
| Grafika i DTP | Canva; materiały do druku; logo i identyfikacja wizualna | QUEST |
| Grafika zaawansowana | programy specjalistyczne (Adobe) | DEKLARACJA |
| Foto/wideo | zdjęcia; wideo; reelsy/tiktoki | DEKLARACJA |
| Social media | zarządzanie platformami; strategia i planowanie publikacji | QUEST |
| Social media zaawansowane | płatne kampanie; Meta Business Suite | DEKLARACJA |
| Web | projektowanie stron | DEKLARACJA |

- **Questy:**

| ID | Tytuł | Polecenie (skrót) | Odpowiedź | Czas | Mierzy |
|---|---|---|---|---|---|
| P-A | Post | Dla zadanego wydarzenia (dostarczony brief: nazwa, data, miejsce, odbiorca, logo i kolory SSUEW) zrób w Canvie grafikę na Instagram plus copy (2–3 zdania) z CTA | PLIK (PNG/PDF lub link) plus TEKST | 20 | Canva, pisanie treści, hashtagi, logo/identyfikacja |
| P-B | Redakcja | Napisz lead artykułu na stronę (3–4 zdania) i zaproponuj tytuł pod SEO z frazą kluczową | TEKST | 10 | SEO, pisanie treści |
| P-C | Materiał do druku | Zaproponuj układ ulotki/plakatu A3 (szkic lub opis układu), uwzględnij wymagania druku | PLIK lub TEKST | 15 | Materiały do druku, logo/identyfikacja |
| P-D | Plan publikacji | Wydarzenie za 2 tygodnie: tygodniowy plan publikacji na 3 kanały z uzasadnieniem wyboru | TEKST/tabela | 15 | Strategia i planowanie, zarządzanie platformami |
| P-E | Ocena treści | Dwa posty różnej jakości: wybierz lepszy i uzasadnij | WYBÓR plus TEKST | 5 | Zarządzanie platformami, pisanie treści |

- **Deklaracje:** Adobe, projektowanie stron, zdjęcia, wideo, reelsy/tiktoki, płatne kampanie, Meta Business Suite (skala 3-stopniowa plus „chcę się rozwijać").
- **Rubryka, szkic (do sfinalizowania przez Alę R.), P-A:**

| Kryterium | 1 | 2 | 3 |
|---|---|---|---|
| Przekaz i hierarchia | Nie wiadomo, o co chodzi / za dużo elementów | Główny przekaz czytelny, hierarchia częściowa | Przekaz widoczny od razu, wyraźna hierarchia (tytuł/data/miejsce/CTA) |
| Spójność z identyfikacją SSUEW | Własne kolory/fonty, brak spójności | Logo i część elementów zgodne | Spójne z identyfikacją Samorządu |
| Copy i CTA | Brak CTA lub błędy | CTA jest, ton niedopasowany do kanału | Jasne CTA, ton dopasowany, brak błędów |
| Gotowość do publikacji | Wymaga przerobienia | Drobne poprawki | Można publikować |

  Kryteria pozostałych questów (opisy poziomów do uzupełnienia przez reviewera): **P-B**: lead (zwięzłość i informacyjność), tytuł SEO (fraza kluczowa, długość), poprawność językowa. **P-C**: czytelność układu, uwzględnienie wymogów druku, spójność identyfikacji. **P-D**: realizm planu, dopasowanie kanałów do odbiorców, jakość uzasadnienia. **P-E**: trafność wyboru, jakość uzasadnienia.
- **Przykłady po oddaniu:** 1–2 realne publikowane prace Samorządu (anonimowe, bez oceniania).
- **Ryzyka:** ocena subiektywna jednej osoby (łagodzone anonimizacją i opisanymi poziomami); Canva wymaga, by uczestnik miał konto lub zespół. [DO USTALENIA: szablon z zespołu Canva SSUEW?]

### 11.2 Human Resources

- **Reviewer:** Lena · **Tryb:** RUBRYKA
- **Kompetencje:** [DO USTALENIA — import ze starego formularza HR]. Robocze [PROPOZYCJA]: rekrutacja i selekcja; onboarding; integracja zespołu; feedback i rozmowy 1:1; mediacja i konflikty; planowanie wydarzeń integracyjnych; komunikacja wewnętrzna.
- **Questy [PROPOZYCJA]:**

| ID | Tytuł | Polecenie | Odpowiedź | Czas |
|---|---|---|---|---|
| H-A | Scenariusz: brak realizacji zadań | Osoba z zespołu od 3 tygodni nie wykonuje zadań. Wybierz najlepszą reakcję z opcji i uzasadnij | WYBÓR plus TEKST | 10 |
| H-B | Onboarding 30 dni | Zaplanuj pierwsze 30 dni nowej osoby w Komisji (struktura: tydzień, cel, działanie) | TEKST/tabela | 15 |
| H-C | Ogłoszenie rekrutacyjne | Napisz krótki post rekrutacyjny do nowych członków | TEKST | 10 |
| H-D | Feedback | Napisz wiadomość z feedbackiem do osoby, która spóźnia się z zadaniami | TEKST | 10 |

- **Rubryka (kryteria):** empatia i ton; konkretność i działanie; zgodność z zasadami organizacji; realizm. Opisy poziomów pisze Lena.
- **Ryzyka:** scenariusze wrażliwe (konflikty). Użyć fikcyjnych sytuacji, nigdy realnych osób z Samorządu.

### 11.3 Kontakty Zewnętrzne (KZ)

- **Reviewer:** Zuzia · **Tryb:** RUBRYKA
- **Kompetencje:** [DO USTALENIA — import]. Robocze [PROPOZYCJA]: komunikacja formalna z partnerami; pozyskiwanie partnerów/sponsorów; research partnerów; ofertowanie (pakiety współpracy); negocjacje; reprezentowanie Samorządu; utrzymanie relacji po współpracy.
- **Questy [PROPOZYCJA]:**

| ID | Tytuł | Polecenie | Odpowiedź | Czas |
|---|---|---|---|---|
| K-A | Mail do partnera | Napisz formalny mail do potencjalnego partnera wydarzenia (rejestr: Pan/Pani, „Z wyrazami szacunku", struktura punktowa) | TEKST | 15 |
| K-B | Odpowiedź na odmowę | Partner odmówił. Napisz odpowiedź podtrzymującą relację | TEKST | 10 |
| K-C | Research | Wskaż 5 potencjalnych partnerów dla wydarzenia X i uzasadnij dopasowanie | TEKST/tabela | 15 |
| K-D | Pakiet współpracy | Opisz ofertę z 3 poziomami świadczeń | TEKST | 15 |

- **Rubryka (kryteria):** adekwatność rejestru i ton; struktura i konkret; dopasowanie propozycji do partnera; profesjonalizm. Opisy poziomów pisze Zuzia.
- **Ryzyka:** quest K-C wymaga wyszukiwania w internecie. Dozwolone, to część kompetencji.

### 11.4 Finanse

- **Reviewer:** Katarzyna Krzepkowska · **Tryb:** KLUCZ
- **Kompetencje:** [DO USTALENIA — import]. Robocze [PROPOZYCJA]: zasady wydatkowania (podanie o wydatek, faktura wystawiana na UEW); kwalifikowalność wydatków; kosztorys i budżet projektu; dokumentowanie wydatków; arkusze (formuły); rozliczanie projektu.
- **Questy [PROPOZYCJA]:**

| ID | Tytuł | Polecenie | Odpowiedź | Ocena |
|---|---|---|---|---|
| F-A | Quiz zasad | 8–10 pytań ABCD o zasady wydatkowania | WYBÓR | AUTO z klucza |
| F-B | Klasyfikacja wydatków | Dla gotowej listy pozycji projektu (budżet z przykładu) oznacz: kwalifikowalny / niekwalifikowalny / wymaga podania; zsumuj kwalifikowalne | WYBÓR plus liczba | AUTO |
| F-C | Faktura na zły podmiot | Opisz krótko, co robisz, gdy sprzedawca wystawił fakturę na niewłaściwy podmiot | WYBÓR plus TEKST | AUTO (wybór) plus CHECKLISTA (tekst) |

- **Klucz:** dostarcza Katarzyna Krzepkowska w oparciu o **obowiązujące zasady UEW/Samorządu**. Kwoty i pozycje w poleceniach to ilustracja, zastąpić realnymi. **Agent nie wymyśla zasad.**

### 11.5 Dydaktyka i Jakość Kształcenia (DiJK)

- **Reviewer:** Martynka S. · **Tryb:** KLUCZ plus CHECKLISTA
- **Kompetencje:** [DO USTALENIA — import]. Robocze [PROPOZYCJA]: Regulamin studiów i prawa studenta; ścieżki eskalacji spraw studenckich; komunikacja z dziekanatem/prowadzącymi/dyrekcją; zbieranie i analiza opinii studentów; podstawy zapewniania jakości kształcenia; pisanie zgłoszeń i pism.
- **Questy [PROPOZYCJA]:**

| ID | Tytuł | Polecenie | Odpowiedź | Ocena |
|---|---|---|---|---|
| D-A | Quiz wiedzy | Pytania o Regulamin studiów i prawa studenta | WYBÓR | AUTO |
| D-B | Ścieżka eskalacji | Student zgłasza problem z oceną. Ułóż kroki we właściwej kolejności | SORTOWANIE | AUTO (klucz kolejności) |
| D-C | Zgłoszenie | Napisz zgłoszenie do właściwej osoby (dziekan/dyrektor) | TEKST | CHECKLISTA (stan faktyczny, podstawa, oczekiwany skutek, ton formalny) |
| D-D | Wnioski z ankiety | Dostają mini-tabelę wyników ankiety; formułują 3 wnioski i 1 rekomendację | TEKST | RUBRYKA lite (trafność, konkret) |

- **Klucz i podstawy prawne** dostarcza Martynka S. Agent nie cytuje przepisów z pamięci.

### 11.6 Administracja

- **Reviewer:** [DO USTALENIA] · **Tryb:** KLUCZ plus CHECKLISTA
- **Kompetencje:** [DO USTALENIA — import]. Robocze [PROPOZYCJA]: protokołowanie; obieg dokumentów i rejestry (CRED/CRA); RODO w praktyce; archiwizacja; redagowanie pism i uchwał; organizacja posiedzeń.
- **Questy [PROPOZYCJA]:**

| ID | Tytuł | Polecenie | Odpowiedź | Ocena |
|---|---|---|---|---|
| A-A | Protokół | Z 1-stronicowych (fikcyjnych) notatek z posiedzenia napisz fragment protokołu | TEKST | CHECKLISTA (data/miejsce, porządek obrad, uchwały z wynikiem głosowania, wymogi formalne) |
| A-B | Klasyfikacja pism | 6 fikcyjnych pism/maili: przypisz kategorię lub rejestr | WYBÓR | AUTO |
| A-C | RODO w praktyce | Ktoś prosi o listę uczestników wydarzenia. Wybierz właściwe postępowanie i uzasadnij | WYBÓR plus TEKST | AUTO (wybór) plus CHECKLISTA |

- **Źródło klucza:** Kompendium Wiedzy Protokolanta (CRA) oraz zasady RODO obowiązujące w Samorządzie (UEW jako administrator, IOD). Klucz dostarcza reviewer; agent nie zgaduje.

---

## 12. Funkcje serwerowe (szkic API GAS)

Wszystkie wywołania klienta przechodzą przez `authorize(email, wymaganaRola, komisja?)`; brak uprawnień zwraca błąd i wpis do `Log`. Żadna funkcja nie zwraca danych bez filtru po roli.

| Grupa | Funkcje |
|---|---|
| Routing | `doGet(e)` (router po roli: uczestnik/reviewer/superadmin), `getContext()` |
| Uczestnik | `getMyQuests()`, `getQuest(id)`, `saveConfidence(questId, 1..5)`, `submitAnswer(payload)`, `uploadFile(questId, file)`, `getKnowledgeQuiz()`, `submitKnowledge(answers)`, `saveDeclarations(items)`, `saveSelfRatingAfter(zgłoszenieId, poziom)`, `getMyCard()` |
| Reviewer | `getReviewQueue()`, `getAnonymousSubmission(id)`, `saveRatings(zgłoszenieId, oceny[])`, `revealAuthors(batchId)`, `getKomisjaHeatmap()`, `editRubric(...)`, `editQuest(...)` |
| Superadmin | `importMembers(range)`, `setSemester(config)`, `getCompletionStatus(komisja?)`, `exportResults()` |
| System | `scoreAuto(zgłoszenieId)`, `recomputeResults(semestr)`, `sendReminders()` (trigger), `purgeOrAnonymize(semestr)` |

---

## 13. Fazy i kryteria ukończenia

| Faza | Zakres | Kryterium ukończenia |
|---|---|---|
| 0 | Plan agenta, akceptacja Mikołaja, ustalenia z sekcji 14 | Zatwierdzony plan i odpowiedzi na pytania krytyczne |
| 1 | Szkielet: projekt `clasp`, repo w `ssuew-it`, arkusz z zakładkami, `authorize()`, logowanie, router ról, `Log` | Zalogowana osoba widzi właściwy ekran dla swojej roli; test negatywny: obca osoba/inna Komisja dostaje odmowę |
| 2 | Quest-flow: lista questów, pewność przed, odpowiedź tekst/plik/link/wybór, zapis do `Zgłoszenia` i Drive | Uczestnik oddaje quest, plik ląduje w folderze Komisji |
| 3 | Ocenianie: kolejka anonimowa, rubryka, `revealAuthors`; auto-scoring trybu KLUCZ | Reviewer ocenia partię, wyniki trafiają do `Oceny` i `WynikiKompetencji` |
| 4 | Karta rozwoju, deklaracje, dopitka wiedzy, heatmapa Komisji | Uczestnik widzi kartę, reviewer heatmapę |
| 5 | Przypomnienia, retencja, dokumentacja dla następcy (README, runbook przekazania) | Następca potrafi wdrożyć system od zera z README |
| 6 | **Pilot Promocji** (styczeń 2027) | Min. 80% osób z Komisji ukończyło, zebrane uwagi |
| 7 | Rozszerzenie: HR i KZ (RUBRYKA), potem Finanse/DiJK/Administracja (KLUCZ) | Wszystkie 6 Komisji ma aktywne questy |

---

## 14. Pytania otwarte (zapytaj człowieka)

1. **Które konto instytucjonalne** jest właścicielem skryptu, arkusza i folderów? [krytyczne] --> *odpowiedź* to będzie konto w pełni instytucjonalne "kontakt@samorzad.ue.wroc.pl"
3. **Pełna lista kompetencji** pozostałych 5 Komisji ze starych formularzy i arkuszy PODSUMOWANIE (Mikołaj musi je udostępnić agentowi lub wyeksportować do pliku).
4. Czy Strefa Działacza ma już logowanie, czy ma tylko linkować do web appa GAS (rekomendacja: tylko link)?
5. Czy Działacze i świeżaki mają **te same** questy (propozycja: tak, z osobnym raportowaniem)? --> *tak*
6. Brief i materiały do questów Promocji: logo, kolory, szablon Canva SSUEW.
7. Źródła kluczy: kto i do kiedy dostarcza klucze (Finanse, DiJK, Administracja) i bank pytań wiedzy ogólnej?
8. Retencja wyników i treść klauzuli informacyjnej (czy konsultować z IOD UEW?).
9. Czy przypomnienia mają wychodzić z konta instytucjonalnego, czy ze skrzynki `kontakt@`? --> *tak*
10. Nazwa repo i konwencja branchy w `ssuew-it`. --> *tak*

---

## 15. Definicja ukończenia całości

- Wszystkie 6 Komisji ma aktywne questy z kompletnymi rubrykami/kluczami zatwierdzonymi przez reviewerów.
- Każdy uczestnik ma kartę rozwoju, każda Komisja heatmapę.
- Testy dostępu: osoba spoza tabeli, uczestnik innej Komisji i reviewer innej Komisji nie widzą cudzych danych.
- README plus runbook przekazania: następca bez wiedzy o projekcie wdraża i utrzymuje system.
- Zero zależności poza Google i repo GitHub.
