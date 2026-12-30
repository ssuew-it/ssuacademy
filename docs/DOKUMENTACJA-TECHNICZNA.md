# Dokumentacja techniczna SSU Academy

Dla osoby, która przejmuje kod: programisty albo następcy z działu IT Samorządu. Opisuje, jak system działa i dlaczego tak. Instrukcje obsługi krok po kroku (wdrożenie, nowy semestr, awarie) są w [RUNBOOK.md](RUNBOOK.md).

Stan na 28 grudnia 2026. Gdy ten dokument i kod mówią co innego, rację ma kod.

**Repozytorium jest publiczne.** Nie wpisuj tu ani nigdzie w repo nazwisk, haseł, sekretów, rubryk, wariantów zadań ani notatek dla oceniających. Takie treści leżą w arkuszu.

## Spis treści

1. [System w skrócie](#1-system-w-skrócie)
2. [Architektura](#2-architektura)
3. [Struktura kodu](#3-struktura-kodu)
4. [Model danych](#4-model-danych)
5. [Warstwa danych: Google Sheets](#5-warstwa-danych-google-sheets)
6. [Logowanie i uprawnienia](#6-logowanie-i-uprawnienia)
7. [Questy](#7-questy)
8. [Ocenianie](#8-ocenianie)
9. [Karta rozwoju, deklaracje, heatmapa](#9-karta-rozwoju-deklaracje-heatmapa)
10. [Grywalizacja](#10-grywalizacja)
11. [Moduły nauki](#11-moduły-nauki)
12. [Narzędzia Zarządu i administratora](#12-narzędzia-zarządu-i-administratora)
13. [Przypomnienia mailowe](#13-przypomnienia-mailowe)
14. [Interfejs, emocje i Nastukan](#14-interfejs-emocje-i-nastukan)
15. [Bezpieczeństwo i dane osobowe](#15-bezpieczeństwo-i-dane-osobowe)
16. [Praca lokalna i testy](#16-praca-lokalna-i-testy)
17. [Wdrożenie i środowisko](#17-wdrożenie-i-środowisko)
18. [Znane ograniczenia](#18-znane-ograniczenia)
19. [Jak dodać…](#19-jak-dodać)
20. [Słownik](#20-słownik)

---

## 1. System w skrócie

SSU Academy to aplikacja webowa Samorządu Studentów UEW. Ma dwie części:

- **Matryca Kompetencji.** Uczestnik rozwiązuje krótkie praktyczne zadania (questy) swojej Komisji. Oceniają je ludzie według rubryki. Uczestnik dostaje kartę rozwoju, a Komisja zbiorczą heatmapę potrzeb szkoleniowych.
- **Moduły nauki.** Krótkie lekcje z pytaniami, dostępne dla każdego konta z domeny Samorządu.

Pięć zasad, z których wynika większość decyzji w kodzie:

| Zasada | Skutek w kodzie |
|---|---|
| Następca musi utrzymać system bez autora | Dane i treści w arkuszu Google, mało usług, polskie nagłówki i komentarze |
| To nie egzamin | Punkty za wykonanie kroku, nigdy za jakość. Brak rankingów |
| Wyniki są prywatne | Jedna bramka `authorize()`, anonimowe ocenianie, próg 3 osób w heatmapie |
| Nic nie ginie | Dane są dopisywane. Poprawiać można tylko listę osób i konfigurację |
| Liczby wynikają ze zdarzeń | Punkty, seria, odznaki i serduszka są wyliczane przy odczycie, bez liczników |

## 2. Architektura

```mermaid
flowchart LR
  U[Przeglądarka] -->|strony, Server Actions| V[Next.js na Vercel]
  U -->|logowanie| G[Google OAuth]
  G --> V
  V -->|token OIDC| W[Google STS<br/>Workload Identity Federation]
  W -->|krótkotrwały dostęp| S[(Arkusz Google)]
  V <-->|odczyt i zapis| S
  V <-->|kopia treści| R[(Vercel Runtime Cache)]
  C[Vercel Cron, codziennie] --> V
  V -->|POST z sekretem| A[Apps Script na kontakt@]
  A -->|GmailApp| M[Skrzynki uczestników]
```

| Warstwa | Technologia |
|---|---|
| Aplikacja | Next.js 16.5 (App Router, `cacheComponents`, `partialPrefetching`), React 19, TypeScript |
| Style | Tailwind CSS 4, tokeny w `src/app/globals.css` |
| Walidacja wejścia | zod 4 |
| Logowanie | Auth.js (next-auth 5 beta), dostawca Google |
| Dane | Google Sheets API przez `googleapis` |
| Testy | Vitest 5 |
| Hosting | Vercel, wdrożenie po każdym pushu na `main` |

Ta wersja Next.js różni się od starszych. Przed zmianami w routingu, cache albo Server Actions przeczytaj przewodniki w `node_modules/next/dist/docs/`.

### Droga jednego żądania

```mermaid
sequenceDiagram
  participant P as Strona lub akcja
  participant S as Serwis
  participant A as authorize()
  participant R as Repository
  participant G as Arkusz
  P->>S: wywołanie z e-mailem z sesji
  S->>A: jakie uprawnienie jest potrzebne
  A->>R: Członkowie, Konfiguracja
  R->>G: odczyt (jeśli cache starszy niż 15 s)
  A-->>S: Actor albo ForbiddenError i wpis w Log
  S->>R: odczyt danych, dopisanie wiersza
  S-->>P: gotowy widok
```

Zasady, których trzymają się wszystkie funkcje:

1. **Strony są cienkie.** Pobierają e-mail z sesji, wołają serwis i renderują wynik.
2. **Uprawnienia sprawdza serwis**, a nie strona. Server Action to publiczny endpoint, więc ukrycie przycisku niczego nie chroni.
3. **Logika domenowa nie ma I/O.** Pliki w `src/lib/domain` to czyste funkcje, które łatwo testować.
4. **`UserError` wolno pokazać użytkownikowi.** Każdy inny błąd trafia do logów Vercel, a użytkownik widzi ogólny komunikat.

## 3. Struktura kodu

| Ścieżka | Zawartość |
|---|---|
| `src/app/` | Strony, `actions.ts` (wszystkie Server Actions), `error.tsx`, `globals.css`, `api/` |
| `src/components/` | Komponenty React |
| `src/lib/auth/` | `authorize.ts` (role i bramka), `identity.ts` (sprawdzenie konta Google) |
| `src/lib/services/` | Przypadki użycia: autoryzacja, odczyt, zapis |
| `src/lib/domain/` | Czyste reguły: punkty, seria, serduszka, odznaki, kompetencje, moduły, czas |
| `src/lib/repo/` | Dostęp do danych: schemat zakładek, arkusz, pamięć, nagłówki, kopie |
| `src/lib/content/` | Teksty i progi interfejsu: klauzula, onboarding, komunikaty czekania |
| `src/lib/seed/` | Dane demo do pracy lokalnej i do pierwszego wypełnienia arkusza |
| `src/auth.ts`, `src/lib/session.ts` | Konfiguracja Auth.js i odczyt e-maila z sesji |
| `scripts/` | Przygotowanie arkusza, raport retencji, obróbka maskotki |
| `test/` | Testy Vitest |
| `design/` | Źródła maskotki. `mascot-v3` jest aktualne |
| `docs/` | Dokumentacja, `mail-relay.gs`, szablon modułu, projekty etapów w `superpowers/` |
| `prywatne/` | Poza repo (gitignore): treści, których nie wolno opublikować |

### Strony

| Adres | Dla kogo | Serwis |
|---|---|---|
| `/` | Każdy. Widok zależy od roli | `participant`, `badges` |
| `/quest/[id]` | Uczestnik Komisji, do której należy quest | `participant`, `scenarios` |
| `/card` | Uczestnik, tylko własna karta | `development`, `badges` |
| `/declarations` | Uczestnik | `development` |
| `/survey` | Uczestnik po ostatnim queście | `pilot` |
| `/learn`, `/learn/[id]`, `/lesson/[id]` | Każde konto z domeny | `learn` |
| `/review`, `/review/[id]` | Osoba oceniająca | `review` |
| `/heatmap` | Członek Zarządu, superadmin | `development` |
| `/content` | Członek Zarządu, superadmin | `content-review` |
| `/members` | Członek Zarządu, superadmin | `members` |
| `/admin/progress` | Superadmin | `pilot` |
| `/admin/settings` | Superadmin | `settings` |
| `/admin/modules` | Superadmin | `learn` |
| `/api/material/[owner]/[id]` | Uczestnik Komisji (wariant tylko po wylosowaniu), osoba oceniająca, superadmin | `materials` |
| `/api/cron/reminders` | Vercel Cron z sekretem | `reminders` |
| `/api/auth/*` | Auth.js | brak |

Parametr `?k=KOMISJA` wybiera Komisję. Osoba bez uprawnień do niej dostaje swoją główną Komisję.

## 4. Model danych

Jedynym źródłem prawdy o zakładkach i kolumnach jest [`src/lib/repo/schema.ts`](../src/lib/repo/schema.ts). Kod używa angielskich kluczy, arkusz polskich nagłówków. Wszystkie wartości są tekstem.

```mermaid
erDiagram
  CZLONKOWIE ||--o{ ZGLOSZENIA : "email"
  CZLONKOWIE ||--o{ ZDARZENIA : "email"
  CZLONKOWIE ||--o{ DEKLARACJE : "email"
  QUESTY ||--o{ ZGLOSZENIA : "quest_id"
  QUESTY ||--o{ SCENARIUSZE : "quest_id"
  QUESTY ||--o{ RUBRYKI : "quest_id"
  QUESTY }o--o{ KOMPETENCJE : "kompetencje_ids"
  ZGLOSZENIA ||--o{ OCENY : "zgłoszenie_id"
  RUBRYKI ||--o{ OCENY : "kryterium_id"
  KOMPETENCJE ||--o{ DEKLARACJE : "kompetencja_id"
  MODULY ||--o{ LEKCJE : "moduł_id"
  LEKCJE ||--o{ KROKI : "lekcja_id"
```

### Ludzie i ustawienia (edytowane ręcznie i z aplikacji)

| Zakładka | Kolumny | Uwagi |
|---|---|---|
| Członkowie | `email`, `imię_nazwisko`, `komisja`, `rola`, `ścieżka`, `semestr_dołączenia`, `aktywny` | `komisja` i `rola` to listy po przecinku. Pierwsza Komisja jest główna |
| Konfiguracja | `semestr`, `deadline`, `superadmini`, `root_folder_id`, `wersja_klauzuli`, `start_świeżątka`, `deadline_świeżątka` | Semestr, terminy i wersja klauzuli pochodzą z pierwszego wiersza danych. Dwie ostatnie kolumny są opcjonalne, ale bez nich nie da się zapisać dat Świeżątek |

### Treści (edytowane ręcznie)

| Zakładka | Kolumny | Uwagi |
|---|---|---|
| Kompetencje | `id`, `komisja`, `klaster`, `nazwa`, `metoda`, `uwagi` | `metoda` = `DEKLARACJA` trafia do ankiety deklaracji |
| Questy | `id`, `komisja`, `kolejność`, `tytuł`, `polecenie`, `typ_odpowiedzi`, `opcje`, `czas_min`, `tryb_oceny`, `kompetencje_ids`, `aktywny`, `materiał`, `opis_materiału`, `ścieżka` | `typ_odpowiedzi`: `TEKST`, `LINK`, `WYBÓR`, także łączone. `ścieżka`: `ŚWIEŻĄTKO` = tylko dla Świeżątek, puste = dla pozostałych |
| Scenariusze | `id`, `quest_id`, `projekt`, `wiadomość`, `notatka_dla_oceniających`, `aktywny`, `materiał`, `opis_materiału` | Warianty do losowania. Materiały: [RUNBOOK, 6c](RUNBOOK.md) |
| Rubryki | `quest_id`, `kryterium_id`, `kryterium`, `poziom`, `opis_poziomu`, `waga` | Jeden wiersz na poziom kryterium |
| Przykłady | `quest_id`, `opis`, `link_lub_file_id` | Uczestnik widzi je w karcie po ocenie |
| Moduły | `id`, `tytuł`, `opis`, `kolejność`, `aktywny` | |
| Lekcje | `id`, `moduł_id`, `kolejność`, `tytuł`, `czas_min`, `aktywny` | `id` unikalne w całym arkuszu |
| Kroki | `lekcja_id`, `kolejność`, `typ`, `tytuł`, `treść`, `opcje`, `poprawna`, `wyjaśnienie` | Format: [RUNBOOK, 6a](RUNBOOK.md) |

### Dane z aplikacji (tylko dopisywane)

| Zakładka | Kolumny | Uwagi |
|---|---|---|
| Zgłoszenia | `id`, `email`, `quest_id`, `semestr`, `pewność_przed`, `odpowiedź`, `samoocena_po`, `status`, `submitted_at` | `odpowiedź` to JSON: `text`, `link`, `choice`, `scenarioId` |
| Oceny | `zgłoszenie_id`, `reviewer_email`, `kryterium_id`, `poziom`, `komentarz`, `ocena_at`, `wynik_auto` | Jeden wiersz na kryterium |
| Deklaracje | `email`, `kompetencja_id`, `doświadczenie`, `chce_rozwijać`, `semestr` | Wygrywa ostatni wpis |
| Zdarzenia | `id`, `email`, `typ`, `punkty`, `kiedy`, `meta` | Dziennik grywalizacji. `meta` to JSON |
| Odznaki | `email`, `odznaka_id`, `pokazano_at` | Zapis znaczy „pokazano”, a nie „zdobyto” |
| Ankieta | `semestr`, `komisja`, `dzień`, `ocena`, `czas`, `co_zmienić` | Celowo bez e-maila i godziny |
| Uwagi | `id`, `kiedy`, `email`, `czego_dotyczy`, `decyzja`, `uwaga` | Uwagi Zarządu do treści |
| Log | `timestamp`, `email`, `akcja`, `obiekt` | Odmowy, zmiany osób i ustawień, przypomnienia |

Kolumny `status`, `samoocena_po` i `wynik_auto` nie sterują niczym. O tym, że zgłoszenie jest ocenione, decyduje istnienie wiersza w Ocenach, a nie `status`.

### Zakładki na przyszłość

`Klucze`, `BankWiedzy` i `WynikiKompetencji` są w schemacie, ale żadna funkcja z nich nie korzysta. Tak samo kolumna `root_folder_id` i typ zdarzenia `KNOWLEDGE`.

### Typy zdarzeń

| Typ | Punkty | Kiedy | `meta` |
|---|---|---|---|
| `CONSENT` | 10 | Akceptacja danej wersji klauzuli | `clause` |
| `CONFIDENCE` | 5 | Razem z oddaniem questa | `questId` |
| `SUBMIT` | 20 | Oddanie questa | `questId`, `submissionId` |
| `DECLARATIONS` | 10 | Pierwsze wypełnienie deklaracji | `semester` |
| `SURVEY` | 10 | Ankieta, raz na semestr i Komisję | `semester`, `committee` |
| `LESSON_DONE` | 15 | Pierwsze ukończenie lekcji | `lessonId`, `moduleId`, `questions`, `firstTry` |
| `SCENARIO` | 0 | Wylosowanie wariantu. Nie liczy się do serii | `questId`, `scenarioId`, `semester` |

### Akcje w Logu

| Akcja | Znaczenie |
|---|---|
| `DENIED:<uprawnienie>:<powód>` | Odmowa dostępu |
| `MEMBER:ADD`, `MEMBER:REMOVE`, `MEMBER:HELPER_ON`, `MEMBER:HELPER_OFF` | Zmiany na liście osób |
| `SETTINGS:DEADLINE`, `MAIL:TEST` | Zmiana terminu, wiadomość próbna |
| `REMINDER:T-7`, `REMINDER:T-3`, `REMINDER:T-1`, `REMINDER:REVIEW` | Wysłane przypomnienia. Zapobiegają podwójnej wysyłce |
| `SETUP_MODULE_TABS` | Utworzenie zakładek modułów |

## 5. Warstwa danych: Google Sheets

Serwisy znają tylko interfejs `Repository` ([`repository.ts`](../src/lib/repo/repository.ts)):

| Metoda | Działanie |
|---|---|
| `readAll(tab)` | Cała zakładka jako tablica obiektów |
| `append(tab, row)` | Dopisuje wiersz albo kilka wierszy jednym zapisem. Powiązane wiersze (np. ocena wszystkich kryteriów) podawaj razem, wtedy zapiszą się wszystkie albo żaden |
| `update(tab, match, patch)` | Zmienia pola. Tylko `members` i `config` |
| `ensureTabs(tabs)` | Tworzy brakujące zakładki i nagłówki, niczego nie nadpisuje |
| `headerIssues()` | Lista zepsutych nagłówków dla administratora |

Są dwie implementacje: `SheetsRepository` (produkcja) i `MemoryRepository` (testy i praca lokalna). Wybiera między nimi `getRepository()` w `src/lib/repo/index.ts`. Zmiana bazy danych wymaga napisania trzeciej implementacji. Serwisy zostają bez zmian.

### Cache i limity

Google pozwala na 60 odczytów i 60 zapisów na minutę na użytkownika, a dla Google całą aplikacją jest jedno konto serwisowe. Zapytanie zbiorcze liczy się jako jedno, więc `SheetsRepository` łączy ruch:

- **Odczyty.** Zakładki potrzebne w tej samej chwili idą jednym `batchGet`, razem z tymi, których ktoś używał w ostatniej minucie. Równoczesne żądania dzielą jeden odczyt.
- **Zapisy.** Zakładka ma jeden zapis naraz. Wiersze, które przyszły w trakcie, idą razem następnym.
- **Google odmawia (429).** Odczyt podaje ostatni stan, najwyżej sprzed 2 minut, razem z własnymi nowymi wierszami. Zapis jest ponawiany przez około minutę, bo po tym czasie limit się odnawia. Innych błędów zapisu nie ponawiamy, bo wiersz mógł już powstać.

`test/load.test.ts` symuluje dzień startu z pilnowaniem limitu, do 100 osób zaczynających w ciągu 10 minut.

| Co | Czas |
|---|---|
| Udany odczyt zakładki | 15 s, osobno w każdej instancji serwera |
| Nieudany odczyt | 20 s, żeby ponowienia nie pogłębiały przekroczenia limitu |
| Sprawdzenie nagłówków | 60 s |
| Kopia treści w Runtime Cache | do 30 dni, platforma może usunąć ją wcześniej |

Zapis odświeża zakładkę tylko w tej instancji, która zapisywała. Inna instancja może przez 15 s pokazywać stary stan. Dotyczy to też ręcznych zmian w arkuszu.

### Zepsute nagłówki

Ludzie edytują arkusz ręcznie, więc aplikacja zakłada, że ktoś kiedyś nadpisze nagłówek. `inspectHeader()` dopasowuje kolumny po nazwie, a potem:

- **nadpisany nagłówek** rozpoznaje po pozycji, jeśli większość kolumn stoi na swoich miejscach,
- **brakująca kolumna w treściach**: podaje ostatnią dobrą wersję (z pamięci instancji albo Runtime Cache),
- **brakująca kolumna w Członkach i Konfiguracji**: podaje ostatnią dobrą wersję tylko z pamięci instancji, bo to dane osobowe i uprawnienia,
- **brakująca kolumna w danych z aplikacji**: zgłasza błąd, bo stary stan ukryłby świeże zgłoszenia.

Superadmin widzi na stronie głównej ostrzeżenie z nazwą zakładki i komórką do poprawy.

### Zapis

- `append()` jest atomowy po stronie Google. Wartości idą w kolejności ze schematu, a w Członkach i Konfiguracji według prawdziwych nagłówków arkusza, bo te zakładki ludzie czasem przestawiają.
- `update()` robi świeży odczyt, znajduje wiersze i zapisuje **tylko zmienione komórki**. Między odczytem a zapisem jest krótkie okno, w którym ktoś mógłby posortować arkusz.
- Wszystko zapisujemy jako `RAW`, więc tekst zaczynający się od `=` nie stanie się formułą.

## 6. Logowanie i uprawnienia

### Logowanie

Auth.js z Google. Sprawdzamy na serwerze trzy rzeczy: adres jest zweryfikowany, kończy się na `ALLOWED_DOMAIN` i pole `hd` w profilu równa się tej domenie. Sesja to JWT ważny 8 godzin. Zawiera tożsamość, a nie role: te są czytane z arkusza przy każdym żądaniu, więc odebranie dostępu działa po kilkunastu sekundach, bez wylogowania.

### Role

| Zapis w kolumnie `rola` | Kto to | W kodzie (`Actor`) |
|---|---|---|
| `UCZESTNIK` | Rozwiązuje questy swoich Komisji | `isParticipant` |
| `REVIEWER` | Członek Zarządu | `isLead`, `reviewerOf` |
| `REVIEWER, UCZESTNIK` | Członek Zarządu, który też rozwiązuje questy (testy wewnętrzne) | wszystkie trzy |
| `UCZESTNIK, ZASTEPCA_REVIEWERA` | Uczestnik oddelegowany do oceniania | `isParticipant`, `reviewerOf` |
| adres w `Konfiguracja.superadmini` | Superadmin | `isSuperadmin` |

Osoba może być w kilku Komisjach. Questy, kartę, deklaracje i ankietę ma w każdej osobno. Punkty i seria są wspólne. **Ocenianie działa tylko w głównej, czyli pierwszej wpisanej Komisji.**

### Bramka

`authorize(repo, email, wymaganie, etykieta)` zwraca `Actor` albo zapisuje odmowę w Logu i rzuca `ForbiddenError`. Sama decyzja to czysta funkcja `decide()`.

| Wymaganie | Uczestnik | Oddelegowany | Członek Zarządu | Superadmin |
|---|---|---|---|---|
| `learner` (moduły) | ✔ | ✔ | ✔ | ✔ |
| `participant` (własne dane) | ✔ | ✔ | gdy ma też `UCZESTNIK` | gdy ma też `UCZESTNIK` |
| `reviewer` (ocenianie) | – | główna Komisja | główna Komisja | każda |
| `content` (treści i klucze) | – | – | główna Komisja, wszystkie moduły | wszystko |
| `roster` (osoby, heatmapa) | – | – | główna Komisja | każda |
| `superadmin` | – | – | – | ✔ |

Każde konto z domeny może uczyć się z modułów, nawet jeśli nie ma go na liście Członków.

Oddelegowany nie widzi treści, bo zobaczyłby warianty i klucz do własnych zadań. Członek Zarządu z rolą `UCZESTNIK` widzi je mimo to, bo na testach sprawdza zadania i jednocześnie je rozwiązuje.

## 7. Questy

```mermaid
stateDiagram-v2
  [*] --> Zablokowany
  Zablokowany --> Otwarty: poprzedni oddany
  Otwarty --> Otwarty: losowanie wariantu, szkic w przeglądarce
  Otwarty --> Oddany: submitQuest
  Oddany --> Oceniony: saveRatings
  Oceniony --> [*]: wynik w karcie rozwoju
```

1. **Zgoda.** Przed pierwszym questem uczestnik akceptuje klauzulę z `src/lib/content/clause.ts`. Zmiana `wersja_klauzuli` w arkuszu wymusza ponowną akceptację.
2. **Kolejność.** Quest odblokowuje się po oddaniu poprzedniego. Nie ma limitu dziennego ani blokady po terminie.
3. **Wariant.** Przy pierwszym otwarciu `ensureScenario()` losuje scenariusz z puli questa: najpierw odrzuca projekty, które ta osoba już miała, potem wybiera spośród najrzadziej wydanych. Wynik zapisuje jako zdarzenie `SCENARIO`, więc odświeżenie strony go nie zmieni. Bez puli quest pokazuje samo polecenie.
4. **Pewność.** Uczestnik podaje pewność 1–5, zanim zobaczy polecenie. Porównanie jej z wynikiem daje lukę pewności.
5. **Szkic.** Niedokończona odpowiedź leży w `localStorage` pod kluczem z e-mailem i id questa, najwyżej 30 dni. Nie trafia na serwer.
6. **Oddanie.** Serwer sprawdza zgodę, kolejność i każdą część odpowiedzi, a potem dopisuje zgłoszenie i dwa zdarzenia. Oddanego questa nie da się zmienić.

### Zdjęcia i filmy

`toMaterial()` w `domain/materials.ts` rozpoznaje link: plik z Dysku to zdjęcie, YouTube to film, a każdy inny adres `https` to odnośnik.

- **Zdjęcie.** Przeglądarka dostaje adres `/api/material/…`, a nie adres pliku. Serwer sprawdza uprawnienia i dopiero wtedy pobiera plik kontem serwisowym (`repo/drive-images.ts`, zakres `drive.readonly`, limit 4 MB, tylko JPG, PNG, WebP i GIF).
- **Film.** Ramka YouTube ładuje się dopiero po kliknięciu, więc wcześniej nic nie trafia do Google.

Gdy w arkuszu są dwa zgłoszenia tego samego questa jednej osoby w semestrze, liczy się pierwsze.

## 8. Ocenianie

- **Anonimowość.** Kolejka i ekran oceny nie zawierają e-maila, nazwiska ani czasu oddania. Zgłoszenie ma kod z pierwszych 6 znaków id.
- **Kolejność** jest inna u każdej osoby oceniającej, żeby dwie osoby rzadko trafiały na to samo zgłoszenie. Wynika ze skrótu SHA-256, nie z czasu.
- **Rubryka.** Trzeba ocenić każde kryterium na poziomie 1–3. Komentarze są opcjonalne. Wynik questa to średnia ważona poziomów.
- **Jedno zgłoszenie ocenia jedna osoba.** Własnego zgłoszenia nie ocenia nikt, także superadmin.
- **Nazwiska** odsłaniają się Członkowi Zarządu i superadminowi, gdy wszystkie cudze zgłoszenia danego questa są ocenione.
- **Osoba oddelegowana** najpierw oddaje własne rozwiązanie questa, bo ekran oceny pokazuje notatkę z kluczem. Nazwisk i heatmapy nie widzi nigdy.

## 9. Karta rozwoju, deklaracje, heatmapa

Wyniki są liczone przy każdym odczycie, więc poprawka oceny w arkuszu od razu zmienia kartę.

| Wielkość | Wzór |
|---|---|
| Wynik questa | średnia ważona poziomów kryteriów, 1–3 |
| Wynik kompetencji | średnia z ocenionych questów, które ją mierzą |
| Poziom | wynik zaokrąglony do 1, 2 lub 3 |
| Luka pewności | `(pewność − 1) / 4 − (wynik − 1) / 2` |
| Ślepa plamka | luka powyżej +0,3 (osoba się przecenia) |
| Niedoszacowanie | luka poniżej −0,3 |

- **Karta** pokazuje oceny z komentarzami, przykłady, do trzech mocnych stron i do trzech obszarów do rozwoju (najpierw ślepe plamki). Każdy widzi tylko swoją.
- **Deklaracje** to osobna warstwa: doświadczenie `BRAK`, `PODSTAWY` lub `ZAAWANSOWANY` i chęć rozwoju. Nigdy nie mieszają się z wynikiem zmierzonym.
- **Heatmapa** pokazuje średnie jednej Komisji bez nazwisk. Wartość z mniej niż 3 osób jest ukryta (`MIN_GROUP_SIZE`). Widoku porównującego Komisje celowo nie ma.

## 10. Grywalizacja

Wszystko wynika z zakładki Zdarzenia. Reguły są w `src/lib/domain`.

| Element | Reguła | Plik |
|---|---|---|
| Punkty | Suma ze zdarzeń. Widzi je tylko właściciel | `gamification.ts` |
| Pasek postępu | Zgoda liczy się jako pierwszy krok | `gamification.ts` |
| Seria | Kolejne dni z aktywnością, strefa Europe/Warsaw | `streak.ts` |
| Zamrożenie | Jedno za każde 7 dni serii, zapas do 2. Ratuje pojedynczy opuszczony dzień | `streak.ts` |
| Odznaki | Lista reguł: pierwszy quest i lekcja, serie 3–180 dni, powrót, ocena, komplet Komisji, moduł | `badges.ts` |
| Serduszka | Tylko moduły. Zapas 3, jedno wraca co 8 godzin. Zużywa je pierwsze ukończenie lekcji, nie błąd | `hearts.ts` |

Odznaka raz pokazana zostaje na zawsze, nawet gdy reguła przestanie być spełniona. Przy więcej niż trzech nowych naraz użytkownik widzi jedno podsumowanie.

## 11. Moduły nauki

`buildCatalog()` w `src/lib/domain/modules.ts` składa moduły z trzech zakładek i sprawdza każdy wiersz. **Lekcja z błędem znika uczestnikom**, a superadmin widzi opis błędu w `/admin/modules`.

| Typ kroku | Co robi uczestnik |
|---|---|
| `KARTA` | Czyta |
| `WYBÓR` | Wybiera jedną odpowiedź |
| `PRAWDA_FAŁSZ` | Ocenia zdanie |
| `SCENARIUSZ` | Wybiera działanie i dostaje komentarz do niego |
| `KOD` | Pisze JavaScript, który przechodzi testy |
| `WIELE` | Zaznacza wszystkie dobre odpowiedzi |
| `KOLEJNOŚĆ` | Układa elementy po kolei |
| `DOPASUJ` | Przypisuje elementy do kategorii |
| `LUKI` | Uzupełnia tekst albo kod wyrazami z listy |
| `LICZBA` | Liczy i wpisuje wynik |
| `WPISZ` | Wpisuje krótką odpowiedź |
| `ZNAJDŹ` | Zaznacza błędne linijki dokumentu lub kodu |
| `TEKST` | Pisze własną odpowiedź i porównuje ją ze wzorem. Bez oceny i bez zapisu |
| `SKRYPT` | Pisze skrypt, uruchamia go i widzi, co wypisał. Klocki wstawiają gotowy kod |
| `STRONA` | Buduje stronę w HTML i CSS z podglądem na żywo |
| `KSIĘGOWANIE` | Zapisuje operację w prostym programie: konto, strona Wn lub Ma, kwota |
| `FORMULARZ` | Przepisuje dane z dokumentu do formularza |

Ocenianie odpowiedzi jest w `domain/step-answers.ts`, a pola odpowiedzi w `components/step-inputs.tsx`, `office-inputs.tsx` (księgowanie i formularz) i `workshop.tsx` (skrypt i strona). Rachunki dekretu są w `domain/posting.ts`. Wszystko działa stuknięciem i klawiaturą, bez przeciągania.

Lekcje otwierają się po kolei. Powtórka nic nie kosztuje i nie daje punktów. Poprawne odpowiedzi trafiają do przeglądarki razem z lekcją, bo moduły służą nauce, a nie sprawdzaniu.

**Krok `KOD`** działa wyłącznie w przeglądarce: Web Worker w ramce z `sandbox`, bez dostępu do sieci i sesji, z limitem 2 sekund. Czas liczy się od chwili, gdy worker jest gotowy, więc wolny telefon nie dostaje komunikatu o pętli bez końca. Serwer nigdy nie wykonuje kodu użytkownika. `SKRYPT` używa tego samego mechanizmu (`use-code-runner.tsx`).

**Krok `STRONA`** pokazuje podgląd w ramce z pustym `sandbox` i CSP, więc skrypty, formularze i sieć w niej nie działają. Wymagania sprawdza `checkPage()` na dokumencie z `DOMParser`, który niczego nie uruchamia.

**Zdjęcie przy kroku** pochodzi z kolumn `materiał` i `opis_materiału`. Pliki z Dysku idą przez `/api/material/step/<lekcja>:<kolejność>`. Zobaczy je każda zalogowana osoba, a w szkicu lekcji tylko osoba sprawdzająca treści. Zły link nie ukrywa lekcji, tylko daje ostrzeżenie w `/admin/modules`.

## 12. Narzędzia Zarządu i administratora

Strona główna pokazuje kartę „Strefa Zarządu” z odnośnikami zależnymi od roli (`src/components/staff-links.tsx`).

| Strona | Możliwości |
|---|---|
| Sprawdź treści (`/content`) | Zadania Komisji z wariantami, kluczem i rubryką oraz lekcje, także wyłączone. Decyzja „Zatwierdzam” albo „Do poprawy” z uwagą. Liczy się ostatnia decyzja każdej osoby, a jedno „do poprawy” przeważa. Zatwierdzenie niczego nie włącza |
| Osoby w Komisji (`/members`) | Dopisanie i usunięcie uczestnika, włączenie pomocy w ocenianiu |
| Postęp questów (`/admin/progress`) | Kto ile questów oddał, cel 80%, wyniki ankiety. Bez ocen |
| Termin i poczta (`/admin/settings`) | Termin questów, stan skrzynki, wiadomość próbna na własny adres |
| Moduły (`/admin/modules`) | Błędy w treści, podgląd szkiców, tworzenie zakładek |

Reguły listy osób (`src/lib/services/members.ts`):

- Adres musi być w domenie Samorządu.
- Usunięcie zmienia listę Komisji albo ustawia `aktywny=FALSE`. Wiersz zostaje, bo zgłoszenia i oceny muszą mieć właściciela.
- Osoba, która wraca, dostaje dane z formularza, więc stare uprawnienia nie wracają.
- Po odejściu z głównej Komisji traci pomoc w ocenianiu, żeby nie przeszła ona na następną Komisję.
- **Roli `REVIEWER` i superadmina nie da się nadać ani zabrać z aplikacji.** Robi się to w arkuszu, żeby przejęte konto nie mogło rozdawać pełnego wglądu.

### Świeżątka

Świeżątko to nie Świeżak. Reguły są w jednym pliku, `domain/tracks.ts`:

- **Zadania.** `questsForTrack()` daje Świeżątku tylko questy z `ŚWIEŻĄTKO` w kolumnie `ścieżka`, a wszystkim innym tylko te bez tego wpisu.
- **Daty.** `scheduleFor()` zwraca termin grupy i to, czy zadania już ruszyły. Przed startem (albo gdy go nie wpisano) Świeżątko widzi datę zamiast questów, a serwer nie wyda mu ani zadania, ani zdjęcia. Nauka działa od razu.
- **Ocenianie.** Kolejka i ekran oceny mówią, że praca jest od Świeżątka, ale nie od kogo. Oddelegowany ocenia je bez oddawania własnej pracy, bo sam tych zadań nie robi. Świeżątko nie może pomagać w ocenianiu.
- **Zestawienia.** Postęp liczy Świeżątka osobno, a heatmapa ich nie obejmuje.

## 13. Przypomnienia mailowe

Vercel Cron wywołuje codziennie o 7:00 UTC `/api/cron/reminders` z nagłówkiem `Authorization: Bearer <CRON_SECRET>`.

| Odbiorca | Kiedy |
|---|---|
| Uczestnik z nieoddanymi questami | 7, 3 i 1 dzień przed terminem swojej grupy (Świeżątka mają osobny). Bez terminu i przed startem nic nie wychodzi |
| Osoba oceniająca | Gdy zgłoszenia czekają co najmniej 5 dni, nie częściej niż co 5 dni |

`planReminders()` układa listę, a `runReminders()` wysyła i dopisuje `REMINDER:*` do Logu **po udanej wysyłce**, więc nieudana próba powtórzy się następnego dnia.

Maile wysyła skrypt [`mail-relay.gs`](mail-relay.gs) na koncie `kontakt@`. Dzięki temu Vercel nie ma dostępu do Gmaila, a jedynie adres skryptu i wspólny sekret. Skrypt odrzuca zły sekret i adresy spoza domeny. Bez zmiennych `MAIL_RELAY_URL` i `MAIL_RELAY_SECRET` cron działa na sucho: liczy, ale nie wysyła.

## 14. Interfejs, emocje i Nastukan

Kierunek opisuje [PRODUCT.md](../PRODUCT.md): telefon jako pierwszy ekran, jeden następny krok, WCAG 2.1 AA. **Ekrany oceniania i administracji są spokojne**, bez ruchu maskotki.

### Momenty trudne emocjonalnie

| Moment | Reakcja | Kod |
|---|---|---|
| Ładowanie strony | Ruszający się Nastukan. Po 4 i 10 s pojawiają się kolejne zdania | `loading-state.tsx` |
| Zapis trwa | „Wysyłam”, po 4 s „już leci”, po 10 s klepsydra i prośba o pozostawienie strony | `content/waiting.ts`, `sending-note.tsx` |
| Błąd | Oddychający Nastukan, zapewnienie, że oddane odpowiedzi są bezpieczne. Po dwóch nieudanych próbach adres kontaktowy | `error.tsx`, `calm-error.tsx` |
| 90 s bez ruchu przy zadaniu | Podpowiedź, jak zacząć | `content/attention.ts` |
| Powrót po minucie w innej karcie | „Hej, dobrze Cię widzieć!” i informacja o szkicu | `use-attention.ts` |
| Oddanie questa | Ruch i deszcz rekwizytów Komisji, punkty wlatują do licznika | `content/quest-rain.ts`, `points-flight.ts` |

Progi 4 s i 10 s są w dwóch miejscach: w `waiting.ts` i w klasach `late-1`, `late-2` w `globals.css`. Zmieniaj je razem. Ekran ładowania nie używa JavaScriptu, bo React nie hydratuje zawartości `<Suspense fallback>` przy pierwszym wejściu.

### Pliki maskotki

16 póz jest wymienionych w `src/lib/mascot-assets.ts`. Każda ma dwa pliki: `public/mascot/<poza>.webp` (statyczny) i `public/mascot/loops/<poza>.webp` (pętla do 500 KB). Przy `prefers-reduced-motion` widać statyczny.

```mermaid
flowchart LR
  P[design/mascot-v3/poses/*.png] -->|npm run mascot| S[public/mascot/*.webp]
  L[design/mascot-v3/loops-src/*.mp4<br/>tło magenta] -->|make-mascot-loop.py| O[public/mascot/loops/*.webp]
  O -->|compose-mascot-loop.mjs<br/>dorysowane rekwizyty| K[sceny promocja, kz, dijk, hr]
```

`make-mascot-loop.py` wycina tło i szuka najlepszego miejsca na zapętlenie. `MASCOT_PINGPONG=1` odtwarza klatki tam i z powrotem: pomaga przy ruchu, który nie wraca do początku. Potrzebuje Pythona z `opencv-python`, `numpy` i `Pillow`.

## 15. Bezpieczeństwo i dane osobowe

| Zagrożenie | Ochrona |
|---|---|
| Obce konto | Sprawdzenie domeny i `hd` na serwerze, lista Członków |
| Wywołanie akcji z pominięciem interfejsu | `authorize()` w każdym serwisie, walidacja zod |
| Podgląd cudzych wyników | Karta bez parametru e-mail, ocenianie w jednej Komisji, próg 3 osób |
| Wyciek klucza do arkusza | Na Vercel nie ma klucza: Workload Identity Federation daje krótkotrwały dostęp |
| Wywołanie crona z zewnątrz | Sekret porównywany w stałym czasie. Bez sekretu endpoint jest zamknięty |
| Nadużycie przekaźnika maili | Sekret i ograniczenie do domeny |
| Kod uczestnika w lekcji | Izolowana ramka w przeglądarce |
| Podstawiona sesja deweloperska | `DEV_FAKE_EMAIL` i `DATA_BACKEND` działają tylko poza `NODE_ENV=production` |

**Dane osobowe:** e-mail, imię i nazwisko, Komisja, odpowiedzi, oceny, zdarzenia. Administratorem jest UEW. Dane z nazwiskiem trzymamy do końca kadencji, potem są anonimizowane ręcznie według [RUNBOOK, sekcja 6](RUNBOOK.md). `npm run retention` pokazuje, ile ich jest.

Dostęp do arkusza powinny mieć tylko konto serwisowe i `kontakt@`. **Kto ma arkusz, widzi wszystko**: nazwiska przy ocenach, klucze i ankiety. Uprawnienia aplikacji go nie obejmują.

## 16. Praca lokalna i testy

```bash
npm install --legacy-peer-deps
DATA_BACKEND=memory DEV_FAKE_EMAIL=dev@samorzad.ue.wroc.pl npm run dev
```

Aplikacja startuje z danymi demo w pamięci, bez Google. Restart serwera je zeruje. W PowerShellu ustaw zmienne przez `$env:DATA_BACKEND = "memory"` i `$env:DEV_FAKE_EMAIL = "…"`.

| `DEV_FAKE_EMAIL` (@samorzad.ue.wroc.pl) | Rola |
|---|---|
| `dev` | Uczestnik dwóch Komisji |
| `zarzad.demo` | Członek Zarządu, który też rozwiązuje questy |
| `delegat.demo` | Uczestnik oddelegowany do oceniania |
| `admin` | Superadmin |

| Polecenie | Co sprawdza |
|---|---|
| `npm test` | Testy reguł i serwisów na `MemoryRepository` |
| `npm run typecheck` | Typy |
| `npm run lint` | ESLint |
| `npm run build` | Budowanie produkcyjne, w tym reguły `cacheComponents` |

Puść wszystkie cztery przed scaleniem do `main`. `typecheck` i `build` uruchamiaj jedno po drugim, bo oba korzystają z typów generowanych w `.next`.

Testy sprawdzają zachowanie serwisów, a nie szczegóły implementacji. Nie ma automatycznych testów przeglądarkowych: ekrany sprawdza się ręcznie, także przy szerokości 360 px. Na Windows uruchamiaj testy ze ścieżki z wielką literą dysku (`D:/…`). Przy `/d/…` Vitest kończy się błędem `reading 'config'`.

## 17. Wdrożenie i środowisko

Push na `main` wdraża produkcję. Zmiany przygotowuje się na gałęzi. Opis zmiennych i wdrożenie od zera: [RUNBOOK, sekcje 2 i 3](RUNBOOK.md).

| Zmienna | Bez niej |
|---|---|
| `SPREADSHEET_ID` | Produkcja nie działa |
| `GCP_WIF_AUDIENCE`, `GCP_SERVICE_ACCOUNT_EMAIL` | Brak dostępu do arkusza na Vercel |
| `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Brak logowania |
| `ALLOWED_DOMAIN` | Przyjmowana jest `samorzad.ue.wroc.pl` |
| `CRON_SECRET` | Cron dostaje 401 |
| `APP_URL` | Maile nie mają linku |
| `MAIL_RELAY_URL`, `MAIL_RELAY_SECRET` | Maile nie wychodzą |

Wymiana tokenu z Google bywa chwilowo odrzucana (`invalid_grant`), głównie tuż po wdrożeniu. Przyczyna nie jest ustalona. `sheets-client.ts` ponawia próbę po 0,5, 1,5 i 3 sekundach. W logach Vercel szukaj wpisów `[wif]`.

**Wycofanie wdrożenia:** Vercel → Deployments → poprzednia wersja → Promote to Production. Danych w arkuszu to nie cofa. Do nich służy Plik → Historia zmian.

## 18. Znane ograniczenia

| Ograniczenie | Skutek | Kiedy się tym zająć |
|---|---|---|
| Arkusz nie ma transakcji | Dwa równoczesne oddania tego samego questa zostawią dwa wiersze i podwójne punkty. Do wyniku liczy się pierwsze zgłoszenie | Gdy pojawi się w praktyce |
| Jak wyżej | Dwie osoby mogą w tej samej chwili ocenić jedno zgłoszenie. Średnia obejmie wtedy obie oceny | Jak wyżej |
| Każdy odczyt pobiera całą zakładkę | Wolniej wraz z liczbą zdarzeń. Założona skala to 100–200 osób | Gdy strony zwolnią albo w logach pojawią się błędy limitu |
| Cache w każdej instancji osobno | Zmiana widoczna z opóźnieniem do 15 s | Akceptowane |
| Punkty, seria i zgoda nie są dzielone na semestry | Po zmianie semestru questy zaczynają się od zera, a punkty zostają. Deklaracje dają punkty tylko raz | Przed drugim rocznikiem zdecydować, czy tak ma być |
| Anonimizacja jest ręczna | Wymaga uwagi człowieka | Koniec kadencji |
| Odpowiedzi to linki, nie pliki | Autor musi udostępnić plik | Jeśli pilotaż pokaże, że to przeszkadza |
| `next-auth` w wersji beta | Aktualizacja może wymagać zmian | Przy aktualizacji zależności |

## 19. Jak dodać…

**Nowy quest.** Wiersz w Questach, rubryka z trzema poziomami na kryterium, warianty w Scenariuszach. Zostaw `aktywny=FALSE`, sprawdź w `/content`, potem włącz. Bez zmian w kodzie.

**Nową lekcję.** Wiersze w Lekcjach i Krokach, podgląd w `/admin/modules`. Bez zmian w kodzie. Szablon: [`szablon-modulu/`](szablon-modulu/README.md).

**Nową Komisję.** Identyfikator w `COMMITTEES` (`auth/authorize.ts`), nazwa w `content/committees.ts`, rekwizyty i ruch w `content/quest-rain.ts`, a potem treści w arkuszu.

**Nową kolumnę.** Dopisz ją na **końcu** zakładki w `schema.ts` i w arkuszu, zanim wdrożysz kod. Jeśli aplikacja ma działać także bez niej, dodaj ją do `OPTIONAL_COLUMNS`. Przy kolumnie w środku nowe wpisy trafiłyby w złe miejsca.

**Nową zakładkę.** Wpis w `TABS`. Jeśli edytują ją ludzie, dodaj ją też do `CONTENT_TABS` w `sheets-repository.ts`. Utwórz ją przez `npm run setup:sheet` albo `ensureTabs()`.

**Nowy typ kroku lekcji.** Wariant w typie `Step`, parser w `STEP_TYPES` (`domain/modules.ts`), ocena w `domain/step-answers.ts`, pole w `step-inputs.tsx`, zapowiedź w `domain/lesson-reactions.ts`, testy w `test/modules.test.ts` i `test/step-answers.test.ts`.

**Nową odznakę.** Definicja w `BADGES` (`domain/badges.ts`). Nie zmieniaj `id` istniejących.

**Nowy ruch Nastukana.** Id w `POSE_IDS`, plik PNG 1024 px w `poses/`, `npm run mascot`, pętla ze skryptu. Test `mascot-assets.test.ts` pilnuje, że oba pliki istnieją.

**Nową akcję.** Serwis zaczynający się od `authorize()`, schemat zod, cienka funkcja w `actions.ts` i test odmowy dla niewłaściwej roli.

## 20. Słownik

| Pojęcie | Znaczenie |
|---|---|
| Quest | Praktyczne zadanie Komisji oceniane przez człowieka |
| Scenariusz, wariant | Konkretna sytuacja wylosowana do questa |
| Rubryka | Kryteria z opisem poziomów 1–3 |
| Klucz, notatka dla oceniających | Na co zwrócić uwagę w danym wariancie. Uczestnik jej nie widzi |
| Główna Komisja | Pierwsza wpisana w kolumnie `komisja` |
| Oddelegowany | Uczestnik z rolą `ZASTEPCA_REVIEWERA` |
| Partia | Wszystkie zgłoszenia jednego questa w semestrze |
| Ścieżka | `ŚWIEŻAK` (pierwszy semestr) i `DZIAŁACZ` robią te same questy. `ŚWIEŻĄTKO` to osoba na okresie próbnym po rekrutacji: ma osobne questy i osobne daty |
| Nastukan | Tukan, maskotka i przewodnik |
| Przekaźnik | Apps Script wysyłający maile z `kontakt@` |
