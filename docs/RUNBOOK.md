# Runbook SSU Academy (przekazanie następcy)

Cel: osoba bez wiedzy o projekcie potrafi wdrożyć system od zera i go utrzymać.
Wszystko, co trzeba, jest w tym repo, arkuszu Google i trzech kontach: GitHub (`ssuew-it`),
Vercel (zespół `ssuew-it`, projekt `ssuew-academy`), Google Cloud (projekt `ssuacademy`).

## 1. Z czego składa się system

| Element | Gdzie | Rola |
|---|---|---|
| Kod | GitHub `ssuew-it/ssuacademy`, gałąź `main` | Każdy push na `main` wdraża się na Vercel |
| Aplikacja | Vercel, projekt `ssuew-academy` (https://ssuew-academy.vercel.app) | Strony, Server Actions, cron przypomnień |
| Dane | Arkusz Google (ID w `SPREADSHEET_ID`) | 20 zakładek, schemat w `src/lib/repo/schema.ts` |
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
6. **Członkowie**: uzupełnij zakładkę `Członkowie` (e-mail, imię, Komisja, rola, ścieżka, `aktywny=TRUE`). Osobie z kilku Komisji wpisz je po przecinku, np. `PROMOCJA, HR`. Pierwsza jest główna. Każda Komisja ma osobne questy, kartę, deklaracje i ankietę, a punkty i seria są wspólne. Questy odblokowują się po kolei, bez limitu dziennego. Rola reviewera działa tylko w głównej Komisji.
   Oceniać może dowolna liczba osób. Członek Zarządu ma rolę `REVIEWER`, a osoba oddelegowana `UCZESTNIK, ZASTEPCA_REVIEWERA`. Osoba oddelegowana ocenia quest dopiero po oddaniu własnego rozwiązania, nie widzi nazwisk ani strony „Sprawdź treści”. Każde zgłoszenie ocenia jedna osoba. Zanim dodasz pierwszą osobę oddelegowaną, ustaw `wersja_klauzuli` na `v2` lub nowszą (klauzula mówi wtedy uczestnikom, kto czyta odpowiedzi).

### Wdrażanie

Projekt `ssuew-academy` jest podpięty do repo GitHub, więc push na `main` wdraża się automatycznie.
Zmiana zmiennych środowiskowych wymaga ponownego wdrożenia (Vercel → Deployments → Redeploy).
Vercel Authentication w projekcie musi być wyłączone (Settings → Deployment Protection), bo aplikacja ma własne logowanie.

## 4. Rok akademicki / nowy semestr

1. W `Konfiguracja` zmień `semestr`, `deadline` (RRRR-MM-DD) i, jeśli zmienia się treść klauzuli, `wersja_klauzuli` (uczestnicy zaakceptują ją ponownie).
2. Zaktualizuj `Członkowie` (dodaj nowych, `aktywny=FALSE` dla odchodzących).
3. Wyniki starego semestru zostają w arkuszu (kolumna `semestr` je rozdziela), więc nic nie trzeba kasować, żeby zacząć nowy.

## 5. Przypomnienia

Cron Vercel (`vercel.json`) wywołuje codziennie o 7:00 UTC `/api/cron/reminders`.
- Uczestnicy z nieoddanymi questami: mail przy T-7, T-3 i T-1 dni do `deadline`.
- Reviewerzy: mail, gdy są zgłoszenia nieocenione od ponad 5 dni (nie częściej niż co 5 dni).
- Wysłane przypomnienia zapisują się w `Log` (akcja `REMINDER:*`), więc nic nie wychodzi dwa razy.

Maile wysyła przekaźnik na koncie `kontakt@`: wdrożenie krok po kroku jest w nagłówku `docs/mail-relay.gs`.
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
   - `email` w zakładkach `Zgłoszenia`, `Deklaracje`, `WynikiKompetencji`, `Zdarzenia`, `Odznaki` i `Log` oraz `reviewer_email` w `Oceny`,
   - `odpowiedź` w `Zgłoszenia` i `komentarz` w `Oceny`: tekst i linki do Canvy lub Dysku mogą wskazywać autora,
   - `co_zmienić` w `Ankieta`, jeśli komentarz zdradza, kto go napisał.
4. Z `Członkowie` usuń osoby, których nie ma już w Samorządzie.
5. Zostają poziomy, kompetencje i semestry, czyli dane do porównań między rocznikami. W małej Komisji sam zestaw wyników może wskazywać osobę, więc porównuj sumy, a nie pojedyncze wiersze.
6. Wyczyszczone dane zostają w historii wersji arkusza Google. Na koniec skopiuj wyczyszczone zakładki do nowego arkusza, podmień `SPREADSHEET_ID` i usuń stary plik.

## 5a. Pilotaż: postęp i ankieta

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

Fragment kodu w `treść` zacznij i zakończ linią z trzema grawisami, bez pustych linii w środku. Kod uczestnika działa tylko w jego przeglądarce, w odizolowanej ramce bez dostępu do sieci i sesji, najwyżej 2 sekundy. Nieudane testy nic nie kosztują, a podejrzenie rozwiązania liczy się jako jedna pomyłka.

Szkic: moduł lub lekcja z `aktywny` = FALSE jest niewidoczny dla uczestników, ale superadmin widzi go i podgląda na `/admin/modules`. Gotowy szablon do wklejenia: `docs/szablon-modulu/`. Sprawdzenie: `/admin/modules` (tylko superadmin) pokazuje błędy, ostrzeżenia i podgląd lekcji bez zapisu postępu. Lekcja z błędem jest ukryta przed uczestnikami. Zmiany widać po ok. 15 s (cache odczytów). Lekcje w module odblokowują się po kolei. Ukończenie pierwszy raz daje 15 punktów (zdarzenie `LESSON_DONE`), powtórki bez punktów. Serduszka to energia na nowe lekcje: zapas 3, jedno wraca co 8 godzin, pierwsze ukończenie lekcji zużywa jedno, błędy w pytaniach nic nie kosztują, powtórki są za darmo (stałe `MAX_HEARTS` i `HEART_REGEN_MS` w `src/lib/domain/hearts.ts`). Stan wynika ze zdarzeń `LESSON_DONE`, więc nie ma nowych zakładek. Matryca nie używa serduszek. Zakładki modułów mogą być puste: aplikacja działa bez nich.

## 6b. Sprawdzanie treści przez Członków Zarządu

Strona `/content` pokazuje zadania jednej Komisji (także wyłączone) z wariantami, kluczem i kryteriami oraz wszystkie moduły nauki. Przy każdej pozycji można kliknąć „Zatwierdzam” albo „Do poprawy”.

- **Kto ma dostęp:** osoba z rolą `REVIEWER` w swojej głównej Komisji i superadmin. Kto ma rolę `UCZESTNIK`, nie wejdzie, nawet jako zastępca reviewera, bo zobaczyłby klucz do własnych zadań.
- **Gdzie są uwagi:** w zakładce `Uwagi`. Powstaje sama przy pierwszym zapisie. Liczy się ostatnia decyzja każdej osoby, a jedno „do poprawy” wygrywa z zatwierdzeniami innych. Superadmin widzi na górze strony otwarte uwagi ze wszystkich Komisji.
- **Pytania do Komisji:** dodaj wiersz z `czego_dotyczy` = `committee:HR` i `decyzja` = `PYTANIE`. Pokaże się nad zadaniami tej Komisji.
- Zatwierdzenie niczego nie włącza. Widoczność nadal ustawia kolumna `aktywny`.

## 7. Co robić, gdy coś nie działa

| Objaw | Sprawdź |
|---|---|
| "Brak dostępu" po zalogowaniu | Czy e-mail jest w `Członkowie` z `aktywny=TRUE` i właściwą rolą. Odmowy widać w zakładce `Log` |
| Strona zgłasza błąd po stronie serwera | Vercel → Logs. Najczęściej brak zmiennej środowiskowej albo arkusz niedostępny dla konta serwisowego |
| Logowanie odrzuca konto | Czy konto ma domenę `@samorzad.ue.wroc.pl` i czy URI przekierowania jest w kliencie OAuth |
| Brak przypomnień | `curl` z sekcji 5 pokaże `planned/sent/failed`. `dryRun: true` = brak zmiennych przekaźnika |
| Limit Google Sheets API | Odczyty są cache'owane 15 s. Przy ~100–200 osobach limit nie powinien być problemem |

### Ostrzeżenie „Arkusz wymaga poprawki”

Widzą je tylko administratorzy, na stronie głównej i w postępie pilotażu. Pierwszy wiersz każdej zakładki to nagłówki, po których aplikacja rozpoznaje kolumny.

- Nadpisany nagłówek: aplikacja działa dalej, bo zna miejsce kolumny. Wpisz nazwę podaną w ostrzeżeniu.
- Brak kolumny w treściach (np. Questy, Rubryki): aplikacja podaje ostatnią dobrą wersję, jeśli ją ma. Kopia leży w pamięci podręcznej Vercela, więc nie zastępuje kopii zapasowej. Przywróć kolumnę przez Plik → Historia zmian.
- Brak kolumny w zakładkach, do których pisze aplikacja (np. Zgłoszenia, Zdarzenia): ekrany pokazują błąd, żeby nie liczyć punktów ze złych danych.
- Przestawione kolumny w tych zakładkach: przywróć kolejność, bo nowe wpisy dopisują się po kolei.

## 8. Czego system celowo nie robi

Nie tworzy rankingów ani porównań między Komisjami, nie pokazuje wyników innym uczestnikom, nie ocenia
„do egzaminu”. Treści merytoryczne (briefy, rubryki, klucze) pochodzą od ludzi. Pola `[PLACEHOLDER — ...]`
oznaczają rzeczy do dostarczenia, nie do zgadywania.
