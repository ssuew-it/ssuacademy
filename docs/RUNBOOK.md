# Runbook SSU Academy (przekazanie następcy)

Cel: osoba bez wiedzy o projekcie potrafi wdrożyć system od zera i go utrzymać.
Jak system działa w środku: [DOKUMENTACJA-TECHNICZNA.md](DOKUMENTACJA-TECHNICZNA.md).
Wszystko, co trzeba, jest w tym repo, arkuszu Google i trzech kontach: GitHub (`ssuew-it`),
Vercel (zespół `ssuew-it`, projekt `ssuew-academy`), Google Cloud (projekt `ssuacademy`).

## 1. Z czego składa się system

| Element | Gdzie | Rola |
|---|---|---|
| Kod | GitHub `ssuew-it/ssuacademy`, gałąź `main` | Każdy push na `main` wdraża się na Vercel |
| Aplikacja | Vercel, projekt `ssuew-academy` (https://ssuew-academy.vercel.app) | Strony, Server Actions, cron przypomnień |
| Dane | Arkusz Google (ID w `SPREADSHEET_ID`) | 21 zakładek, schemat w `src/lib/repo/schema.ts` |
| Dostęp do arkusza | Konto serwisowe `ssuacademy-sheets@ssuacademy.iam.gserviceaccount.com` | Na Vercel przez Workload Identity Federation (bez klucza) |
| Logowanie | Klient OAuth w GCP (`AUTH_GOOGLE_ID/SECRET`) | Tylko `@samorzad.ue.wroc.pl` |
| Maile | Apps Script `docs/mail-relay.gs` na koncie `kontakt@` | Przypomnienia wychodzą ze skrzynki instytucjonalnej |

## 2. Zmienne środowiskowe (Vercel → Settings → Environment Variables)

| Zmienna | Znaczenie |
|---|---|
| `SPREADSHEET_ID` | ID arkusza z danymi |
| `ALLOWED_DOMAIN` | `samorzad.ue.wroc.pl` |
| `AUTH_SECRET` | Losowy sekret Auth.js (`npx auth secret`) |
| `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | Klient OAuth z GCP |
| `GCP_WIF_AUDIENCE` | `//iam.googleapis.com/projects/<NR_PROJEKTU>/locations/global/workloadIdentityPools/<POOL>/providers/<PROVIDER>` |
| `GCP_SERVICE_ACCOUNT_EMAIL` | Konto serwisowe z dostępem do arkusza |
| `CRON_SECRET` | Sekret crona (Vercel dołącza go do wywołań `/api/cron/*`) |
| `APP_URL` | Publiczny adres aplikacji (do linków w mailach) |
| `MAIL_RELAY_URL`, `MAIL_RELAY_SECRET` | Przekaźnik maili (sekcja 5). Bez nich przypomnienia działają "na sucho" |

Lokalnie używasz `.env.local` (szablon: `.env.example`), a zamiast WIF możesz dać `GOOGLE_SERVICE_ACCOUNT_JSON`.
Nigdy nie commituj `.env.local` ani kluczy.

## 3. Wdrożenie od zera

1. **GCP**: projekt `ssuacademy`, włączone API Google Sheets. Konto serwisowe dostaje dostęp *Edytujący* do arkusza (udostępnij arkusz na jego adres e-mail). Poza kontem serwisowym i `kontakt@` nikt nie ma dostępu do arkusza.
2. **Workload Identity Federation** (IAM → Workload Identity Federation): utwórz pulę i dostawcę typu OIDC z URL wystawcy `https://oidc.vercel.com/ssuew-it` i dozwoloną publicznością `https://vercel.com/ssuew-it`. Mapowanie atrybutów: `google.subject = assertion.sub`. Na koncie serwisowym nadaj rolę *Workload Identity User* podmiotowi `principal://iam.googleapis.com/projects/<NR>/locations/global/workloadIdentityPools/<POOL>/subject/owner:ssuew-it:project:ssuew-academy:environment:production`.
3. **OAuth**: APIs & Services → Credentials → klient typu Web. Dozwolone URI przekierowania: `https://<domena>/api/auth/callback/google` (i `http://localhost:3000/api/auth/callback/google` lokalnie).
4. **Arkusz**: `npm run setup:sheet -- --superadmin adres@samorzad.ue.wroc.pl`, potem `npm run seed:sheet` (kompetencje i questy Promocji; rubryki i scenariusze wklej ręcznie, zob. `docs/tresci-promocja/README.md`). `setup:sheet` jest idempotentny: po aktualizacji aplikacji dodaje brakujące zakładki, np. `Odznaki` (etap 4a). Uruchom go przed wdrożeniem wersji z odznakami, inaczej strona główna i karta nie wczytają zakładki `Odznaki`.
5. **Vercel**: zaimportuj repo, ustaw zmienne z sekcji 2, wdróż z `main`.
6. **Członkowie**: uczestników dopisuje Członek Zarządu w aplikacji („Osoby w Komisji”). Członków Zarządu wpisz w arkuszu, bo ich ról aplikacja nie zmienia. Możesz też uzupełnić całą zakładkę `Członkowie` (e-mail, imię, Komisja, rola, ścieżka, `aktywny=TRUE`). Osobie z kilku Komisji wpisz je po przecinku, np. `PROMOCJA, HR`. Pierwsza jest główna. Każda Komisja ma osobne questy, kartę, deklaracje i ankietę, a punkty i seria są wspólne. Questy odblokowują się po kolei, bez limitu dziennego. Rola reviewera działa tylko w głównej Komisji.
   Oceniać może dowolna liczba osób. Członek Zarządu ma rolę `REVIEWER`, a jeśli sam też ma rozwiązywać questy (np. na testach wewnętrznych), `REVIEWER, UCZESTNIK`. Osoba oddelegowana `UCZESTNIK, ZASTEPCA_REVIEWERA`. Osoba oddelegowana ocenia quest dopiero po oddaniu własnego rozwiązania, nie widzi nazwisk ani stron „Sprawdź treści” i „Heatmapa”. Każde zgłoszenie ocenia jedna osoba. Zanim dodasz pierwszą osobę oddelegowaną, ustaw `wersja_klauzuli` na `v2` lub nowszą (klauzula mówi wtedy uczestnikom, kto czyta odpowiedzi).

### Wdrażanie

Projekt `ssuew-academy` jest podpięty do repo GitHub, więc push na `main` wdraża się automatycznie.
Zmiana zmiennych środowiskowych wymaga ponownego wdrożenia (Vercel → Deployments → Redeploy).
Vercel Authentication w projekcie musi być wyłączone (Settings → Deployment Protection), bo aplikacja ma własne logowanie.

## 4. Rok akademicki / nowy semestr

1. W `Konfiguracja` zmień `semestr` i, jeśli zmienia się treść klauzuli, `wersja_klauzuli` (uczestnicy zaakceptują ją ponownie). Termin ustaw w aplikacji: „Termin i poczta”.
2. Zaktualizuj listę osób: w aplikacji („Osoby w Komisji”), a Członków Zarządu w arkuszu. Odchodzący dostają `aktywny=FALSE`, wierszy nie kasuj.
3. Wyniki starego semestru zostają w arkuszu (kolumna `semestr` je rozdziela), więc nic nie trzeba kasować, żeby zacząć nowy.

### 4a. Świeżątka (okres próbny po rekrutacji)

1. W zakładce `Konfiguracja` dopisz na końcu nagłówki `start_świeżątka` i `deadline_świeżątka`, a w `Questy` nagłówek `ścieżka`. Wystarczy raz.
2. Przy zadaniach Świeżątek wpisz w kolumnie `ścieżka` wartość `ŚWIEŻĄTKO`. Pozostałe zostaw puste.
3. W aplikacji, w „Termin i poczta”, ustaw daty Świeżątek.
4. Osoby dopisz w „Osoby w Komisji” ze ścieżką „Świeżątko”. Można to zrobić przed startem: zobaczą datę i będą mogły korzystać z nauki.

Jeśli ktoś ma wpisaną złą ścieżkę, popraw ją w zakładce `Członkowie`.

### 4b. Przed startem (po testach wewnętrznych)

Start: 1 lutego 2027, termin 7 marca. Świeżątka: od 30 marca do 13 kwietnia. Zacznij dzień lub dwa wcześniej, gdy nikt już nie testuje.

1. Zrób kopię arkusza (Plik → Utwórz kopię). Zawiera dane osobowe, więc trzymaj ją na Dysku Samorządu i usuń, gdy start się uda.
2. Przejrzyj `Uwagi`. Popraw treści albo odłóż uwagi na później. Tej zakładki nie czyść, dopóki coś w niej czeka.
3. Usuń wiersze z testów, a wiersz 1 z nagłówkami zostaw: `Zgłoszenia`, `Oceny`, `Deklaracje`, `WynikiKompetencji`, `Zdarzenia`, `Odznaki`, `Ankieta`. Wyczyść je wszystkie za jednym razem, bo punkty, seria i oceny liczą się z kilku zakładek naraz. W `Zdarzenia` jest też akceptacja klauzuli, więc każdy zobaczy ją ponownie.
4. W `Log` usuń wiersze z akcją zaczynającą się od `REMINDER:`. Bez tego osoby, które dostały przypomnienie na testach, nie dostaną prawdziwego.
5. W `Członkowie` sprawdź role i Komisje, a kontom testowym wpisz `aktywny=FALSE`.
6. W `Questy` sprawdź, czy zadania mają `aktywny=TRUE`. Zadania Świeżątek włącz dopiero przed 30 marca, gdy Członkowie Zarządu je sprawdzą.
7. W „Termin i poczta” ustaw termin i wyślij wiadomość próbną.
8. Zaloguj się i sprawdź, czy licznik punktów pokazuje 0, a data jest dobra. Zmiany w arkuszu widać w aplikacji po chwili.

## 5. Przypomnienia

Cron Vercel (`vercel.json`) wywołuje codziennie o 7:00 UTC `/api/cron/reminders`.
- Uczestnicy z nieoddanymi questami: mail przy T-7, T-3 i T-1 dni do `deadline`.
- Reviewerzy: mail, gdy są zgłoszenia nieocenione od ponad 5 dni (nie częściej niż co 5 dni).
- Wysłane przypomnienia zapisują się w `Log` (akcja `REMINDER:*`), więc nic nie wychodzi dwa razy.

### Podłączenie skrzynki

Maile wysyła przekaźnik, czyli mały skrypt na koncie `kontakt@`. Robi się to raz:

1. Zaloguj się na `kontakt@` i wejdź na script.google.com → Nowy projekt. Wklej całą zawartość `docs/mail-relay.gs` i zapisz.
2. Ustawienia projektu (koło zębate) → Właściwości skryptu → dodaj `SECRET`. Wartość to długi losowy ciąg, np. z menedżera haseł. Nie wysyłaj go mailem ani czatem.
3. W edytorze wybierz funkcję `testSend`, kliknij Uruchom i zgódź się na wysyłanie maili. Na `kontakt@` powinna przyjść wiadomość.
4. Wdróż → Nowe wdrożenie → Aplikacja internetowa. Wykonuj jako: Ja. Kto ma dostęp: Wszyscy. Skopiuj adres kończący się na `/exec`.
5. Vercel → projekt `ssuew-academy` → Settings → Environment Variables (Production): `MAIL_RELAY_URL` = adres z kroku 4, `MAIL_RELAY_SECRET` = ten sam ciąg co `SECRET`. Sprawdź, czy są też `CRON_SECRET` i `APP_URL`.
6. Vercel → Deployments → ostatnie wdrożenie → Redeploy.
7. W aplikacji otwórz „Termin i poczta” i wyślij wiadomość próbną. Przyjdzie na Twój adres.

Po zmianie kodu skryptu zrób nową wersję istniejącego wdrożenia (Wdróż → Zarządzaj wdrożeniami → Edytuj), wtedy adres się nie zmieni.

### Sprawdzanie z wiersza poleceń

Bez `MAIL_RELAY_URL` i `MAIL_RELAY_SECRET` cron nic nie wysyła (odpowiada `dryRun: true`).
Ręczne wywołanie (bash): `curl -H "Authorization: Bearer $CRON_SECRET" https://<domena>/api/cron/reminders`.
W PowerShellu `curl` to alias `Invoke-WebRequest`, więc: `Invoke-RestMethod -Uri "https://<domena>/api/cron/reminders" -Headers @{ Authorization = "Bearer <CRON_SECRET>" }` (pole `dryRun` ma być `False`).

Test przekaźnika w dwóch krokach:
1. W edytorze Apps Script uruchom `testSend` (zgoda na wysyłanie maili, mail na kontakt@).
2. Test sekretu i adresu `/exec` jednym mailem na wskazany adres w domenie Samorządu (odpowiedź `OK` = działa, `ERR unauthorized` = zły sekret, `ERR domain` = adres spoza domeny).
   PowerShell:
   ```powershell
   $body = @{ secret = "<MAIL_RELAY_SECRET>"; to = "adres@samorzad.ue.wroc.pl"; subject = "Test"; body = "Test przekaźnika" } | ConvertTo-Json
   Invoke-RestMethod -Method Post -Uri "<MAIL_RELAY_URL>" -ContentType "text/plain" -Body $body
   ```
   bash: `curl -L -X POST -H "Content-Type: text/plain" -d '{"secret":"<MAIL_RELAY_SECRET>","to":"adres@samorzad.ue.wroc.pl","subject":"Test","body":"Test"}' "<MAIL_RELAY_URL>"`

## 6. Retencja danych

Zasada (decyzja z 2026-12-24): dane osobowe do końca kadencji, potem anonimizacja. IOD UEW (iod@ue.wroc.pl) zostawił okres do decyzji Samorządu i zaproponował anonimizację. Uczestnik widzi tę zasadę w klauzuli na ekranie startowym.

System nie kasuje danych sam (zakładki są tylko dopisywane). Po kadencji:
1. `npm run retention` pokazuje, ile danych osobowych jest w którym semestrze.
2. Zrób roboczą kopię arkusza (Plik → Utwórz kopię) na wypadek pomyłki. Usuń ją po zakończeniu, bo zawiera pełne dane.
3. W wierszach zakończonej kadencji wyczyść:
   - `email` w zakładkach `Zgłoszenia`, `Deklaracje`, `WynikiKompetencji`, `Zdarzenia`, `Odznaki`, `Uwagi` i `Log` oraz `reviewer_email` w `Oceny`,
   - `odpowiedź` w `Zgłoszenia` i `komentarz` w `Oceny`: tekst i linki do Canvy lub Dysku mogą wskazywać autora,
   - `co_zmienić` w `Ankieta`, jeśli komentarz zdradza, kto go napisał.
4. Z `Członkowie` usuń osoby, których nie ma już w Samorządzie.
5. Zostają poziomy, kompetencje i semestry, czyli dane do porównań między rocznikami. W małej Komisji sam zestaw wyników może wskazywać osobę, więc porównuj sumy, a nie pojedyncze wiersze.
6. Wyczyszczone dane zostają w historii wersji arkusza Google. Na koniec skopiuj wyczyszczone zakładki do nowego arkusza, podmień `SPREADSHEET_ID` i usuń stary plik.

## 5a. Postęp questów i ankieta

- `/admin/progress` (tylko superadmin) pokazuje, ile osób w każdej Komisji oddało wszystkie aktywne questy, i wyniki ankiety. Nie pokazuje ocen.
- Po ostatnim queście uczestnik widzi krótką ankietę. Odpowiedzi trafiają do zakładki `Ankieta`, którą aplikacja tworzy sama przy pierwszej odpowiedzi. Zakładka nie zawiera e-maili ani godzin. Komentarze mogą zawierać dane osobowe, więc przejrzyj je przy retencji (sekcja 6).
- Niedokończone odpowiedzi na questy zapisują się tylko w przeglądarce uczestnika. Nie ma ich w arkuszu i nie widać ich na innym urządzeniu.

## 6a. Moduły nauki (dodawanie lekcji)

Treść modułów wpisuje superadmin w arkuszu. Po `npm run setup:sheet` istnieją zakładki `Moduły`, `Lekcje`, `Kroki`.

1. `Moduły`: `id` (np. REGULAMIN), `tytuł`, `opis`, `kolejność`, `aktywny` (TRUE).
2. `Lekcje`: `id` (unikalne w całym arkuszu, np. REGULAMIN-1), `moduł_id`, `kolejność`, `tytuł`, `czas_min`, `aktywny`.
3. `Kroki`: `lekcja_id`, `kolejność`, `typ`, `tytuł`, `treść`, `opcje`, `poprawna`, `wyjaśnienie`. Akapity w `treść` rozdziela pusta linia.

| typ | wymagane | `poprawna` |
|---|---|---|
| KARTA | `treść` | puste |
| WYBÓR | `treść`, `opcje` (min. 2, rozdzielone `\|`) | numer opcji od 1 |
| PRAWDA_FAŁSZ | `treść` | PRAWDA lub FAŁSZ |
| SCENARIUSZ | `treść`, `opcje` w formie `działanie::komentarz` | numer najlepszej opcji albo puste (każda opcja akceptowalna) |
| KOD | `treść`, `opcje`: kod startowy, linia `===`, przykładowe rozwiązanie (JavaScript) | testy, każdy w osobnej linii: `suma(2, 3) => 5` (tekst w wyniku w cudzysłowie) |
| WIELE | `treść`, `opcje` | numery dobrych opcji: `1,3` |
| KOLEJNOŚĆ | `treść`, `opcje` w dobrej kolejności, co najmniej 3 (aplikacja sama je potasuje) | puste |
| DOPASUJ | `treść`, `opcje` w formie `element::kategoria` | puste |
| LUKI | `treść` z lukami `___` (także we fragmencie kodu), `opcje`: wyrazy do wyboru | numer wyrazu dla każdej luki po kolei: `2,1` |
| LICZBA | `treść`, `opcje`: jednostka, np. `zł` (może być puste) | wynik: `1230,50` albo z tolerancją `33,3 ± 0,1` |
| WPISZ | `treść` | przyjmowane odpowiedzi rozdzielone `\|` (wielkość liter i cudzysłów bez znaczenia) |
| ZNAJDŹ | `treść`, `opcje`: dokument albo kod, co najmniej 3 linie | numery błędnych linii, puste nie liczą się do numeracji: `2,5` |
| TEKST | `treść`, `opcje`: lista kontrolna | przykładowa odpowiedź. Krok bez oceny, a tekst uczestnika nigdzie się nie zapisuje |
| SKRYPT | `treść`, `opcje`: kod startowy, linia `===`, przykładowe rozwiązanie i, jeśli chcesz, druga linia `===` z klockami | co skrypt ma wypisać, linia po linii. `~tekst` znaczy: ten tekst ma być gdzieś w wyniku. Puste: wystarczy cokolwiek wypisać |
| STRONA | `treść`, `opcje` jak w SKRYPT, tylko z kodem HTML i CSS | wymagania, każde w osobnej linii: `h1 => nagłówek`, `li x3 => trzy punkty`, `css:background => kolor tła` |
| KSIĘGOWANIE | `treść`, `opcje`: plan kont, każde konto w osobnej linii: `402 Usługi obce` | zapis, każda pozycja w osobnej linii: `Wn 402 1000`. Suma Wn musi się równać sumie Ma |
| FORMULARZ | `treść`, `opcje`: pola, każde w osobnej linii: `Do zapłaty::1230` albo lista z gwiazdką przy dobrej odpowiedzi: `Rodzaj::Materiały\|*Usługi obce` | puste |

Klocek w SKRYPT i STRONA to linia `Nazwa::kod`. Kolejne linie bez `::` należą do tego samego klocka. Uczestnik stuka nazwę, a kod wskakuje do edytora.

**Zdjęcie przy pytaniu.** Zakładka `Kroki` może mieć na końcu kolumny `materiał` i `opis_materiału`, takie same jak w zadaniach (punkt 6c). Obrazki narysowane do lekcji leżą w aplikacji, więc wpisuje się ścieżkę, np. `/nauka/faktura-ulotki.svg`. W opisie podaj wszystkie dane potrzebne do odpowiedzi, bo osoba, która nie widzi obrazka, ma tylko ten opis.

**Uwaga na daty.** Arkusz zamienia `1,2,4` na datę. Wpisz apostrof na początku: `'1,2,4`.

W typach od WIELE do TEKST opcje możesz wpisać po jednej w linii (Alt+Enter w komórce) albo rozdzielić znakiem `|`. Kod i dłuższe zdania wpisuj w liniach. Wypunktowanie w `treść` to linie zaczynające się od `- `, oddzielone od reszty pustą linią.

Fragment kodu w `treść` zacznij i zakończ linią z trzema grawisami, bez pustych linii w środku. Kod uczestnika działa tylko w jego przeglądarce, w odizolowanej ramce bez dostępu do sieci i sesji, najwyżej 2 sekundy od startu kodu. Nieudane testy nic nie kosztują, a podejrzenie rozwiązania liczy się jako jedna pomyłka.

Szkic: moduł lub lekcja z `aktywny` = FALSE jest niewidoczny dla uczestników, ale superadmin widzi go i podgląda na `/admin/modules`. Gotowy szablon do wklejenia: `docs/szablon-modulu/`. Sprawdzenie: `/admin/modules` (tylko superadmin) pokazuje błędy, ostrzeżenia i podgląd lekcji bez zapisu postępu. Lekcja z błędem jest ukryta przed uczestnikami. Zmiany widać po ok. 15 s (cache odczytów). Lekcje w module odblokowują się po kolei. Ukończenie pierwszy raz daje 15 punktów (zdarzenie `LESSON_DONE`), powtórki bez punktów. Serduszka to energia na nowe lekcje: zapas 3, jedno wraca co 8 godzin, pierwsze ukończenie lekcji zużywa jedno, błędy w pytaniach nic nie kosztują, powtórki są za darmo (stałe `MAX_HEARTS` i `HEART_REGEN_MS` w `src/lib/domain/hearts.ts`). Stan wynika ze zdarzeń `LESSON_DONE`, więc nie ma nowych zakładek. Matryca nie używa serduszek. Zakładki modułów mogą być puste: aplikacja działa bez nich.

## 6b. Sprawdzanie treści przez Członków Zarządu

Strona `/content` pokazuje zadania jednej Komisji (także wyłączone) z wariantami, kluczem i kryteriami oraz wszystkie moduły nauki. Przy każdej pozycji można kliknąć „Zatwierdzam” albo „Do poprawy”.

- **Kto ma dostęp:** osoba z rolą `REVIEWER` w swojej głównej Komisji i superadmin. Uczestnik nie wejdzie, nawet jako zastępca reviewera, bo zobaczyłby klucz do własnych zadań. Członek Zarządu z rolą `REVIEWER, UCZESTNIK` zachowuje dostęp.
- **Gdzie są uwagi:** w zakładce `Uwagi`. Powstaje sama przy pierwszym zapisie. Liczy się ostatnia decyzja każdej osoby, a jedno „do poprawy” wygrywa z zatwierdzeniami innych. Superadmin widzi na górze strony otwarte uwagi ze wszystkich Komisji.
- **Pytania do Komisji:** dodaj wiersz z `czego_dotyczy` = `committee:HR` i `decyzja` = `PYTANIE`. Pokaże się nad zadaniami tej Komisji.
- Zatwierdzenie niczego nie włącza. Widoczność nadal ustawia kolumna `aktywny`.

## 6c. Zdjęcia i filmy w zadaniach

Zakładki `Questy`, `Scenariusze` i `Kroki` mają na końcu dwie kolumny: `materiał` (link) i `opis_materiału`. Materiał w Quescie widzą wszyscy, a w Scenariuszu tylko osoby, które wylosowały ten wariant. Puste pole jest w porządku: uczestnik nic nie zobaczy, a Członek Zarządu przeczyta na `/content`, że miejsce czeka.

| Co wkleić | Co zobaczy uczestnik |
|---|---|
| Link do zdjęcia na Dysku Google (`drive.google.com/file/d/…`) | Zdjęcie w treści zadania |
| Link do YouTube, także Shorts | Film odtwarzany w aplikacji. Może być niepubliczny, ale nie prywatny |
| Inny link `https://` | Przycisk otwierający nową kartę |

**Raz, przed pierwszym zdjęciem z Dysku:**

1. W Google Cloud, w projekcie aplikacji, włącz **Google Drive API**.
2. Utwórz na Dysku folder na materiały i udostępnij go kontu serwisowemu aplikacji jako **Wyświetlający** (to samo konto, które ma dostęp do arkusza). Folder nie musi być publiczny. Jeśli konto dostało rolę wyżej, z folderu nadrzędnego, nie zmieniaj jej tutaj: zmiana obejmie też folder nadrzędny.

Zdjęcie: JPG, PNG, WebP albo GIF, najwyżej 4 MB. Zdjęcia z iPhone'a w formacie HEIC trzeba najpierw zapisać jako JPG. Filmu nie wgrywaj na Dysk, tylko na YouTube jako niepubliczny.

W `opis_materiału` napisz, co widać. Przeczyta to osoba, która nie widzi obrazu. Zanim wkleisz zdjęcie z rozpoznawalnymi osobami, upewnij się, że zgodziły się na takie użycie.

## 7. Co robić, gdy coś nie działa

| Objaw | Sprawdź |
|---|---|
| "Brak dostępu" po zalogowaniu | Czy e-mail jest w `Członkowie` z `aktywny=TRUE` i właściwą rolą. Odmowy widać w zakładce `Log` |
| Strona zgłasza błąd po stronie serwera | Vercel → Logs. Najczęściej brak zmiennej środowiskowej albo arkusz niedostępny dla konta serwisowego |
| Logowanie odrzuca konto | Czy konto ma domenę `@samorzad.ue.wroc.pl` i czy URI przekierowania jest w kliencie OAuth |
| Brak przypomnień | „Termin i poczta”: czy termin jest ustawiony, a skrzynka podłączona. `curl` z sekcji 5 pokaże `planned/sent/failed`. `dryRun: true` = brak zmiennych przekaźnika |
| Zamiast zdjęcia w zadaniu widać komunikat | Czy folder jest udostępniony kontu serwisowemu, czy Google Drive API jest włączone, czy plik to JPG, PNG, WebP lub GIF do 4 MB |
| Limit Google Sheets API | Aplikacja łączy odczyty i zapisy, a odrzucony zapis ponawia przez około minutę. Symulacja startu przechodzi przy 100 osobach w 10 minut. W logach Vercel szukaj wpisów `[arkusz]`. Jeśli powtarzają się codziennie, poproś o wyższy limit w Google Cloud (IAM → Quotas, Google Sheets API). To nic nie kosztuje |

### Ostrzeżenie „Arkusz wymaga poprawki”

Widzą je tylko administratorzy, na stronie głównej i w „Postępie questów”. Pierwszy wiersz każdej zakładki to nagłówki, po których aplikacja rozpoznaje kolumny.

- Nadpisany nagłówek: aplikacja działa dalej, bo zna miejsce kolumny. Wpisz nazwę podaną w ostrzeżeniu.
- Brak kolumny w treściach (np. Questy, Rubryki): aplikacja podaje ostatnią dobrą wersję, jeśli ją ma. Kopia leży w pamięci podręcznej Vercela, więc nie zastępuje kopii zapasowej. Przywróć kolumnę przez Plik → Historia zmian.
- Brak kolumny w zakładkach, do których pisze aplikacja (np. Zgłoszenia, Zdarzenia): ekrany pokazują błąd, żeby nie liczyć punktów ze złych danych.
- Przestawione kolumny w tych zakładkach: przywróć kolejność, bo nowe wpisy dopisują się po kolei.

## 8. Czego system celowo nie robi

Nie tworzy rankingów ani porównań między Komisjami, nie pokazuje wyników innym uczestnikom, nie ocenia
„do egzaminu”. Treści merytoryczne (briefy, rubryki, klucze) pochodzą od ludzi. Pola `[PLACEHOLDER — ...]`
oznaczają rzeczy do dostarczenia, nie do zgadywania.
