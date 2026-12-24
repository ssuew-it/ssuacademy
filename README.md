# SSU Academy: Matryca Kompetencji SSUEW („Skill Matrix 2.0")

Platforma rozwoju Samorządu Studentów UEW. Pierwszy moduł to Matryca Kompetencji:
praktyczne questy zamiast samooceny, karta rozwoju dla uczestnika, heatmapa dla Komisji.
Projekt GCP: `ssuacademy`. Maskotka-przewodnik: **Nastukan** (wersja 2, styl przyjaznej
aplikacji edukacyjnej). Źródła póz: `design/mascot-v2`, lekkie WebP: `public/mascot` (`npm run mascot`).
Pełna specyfikacja: `SPEC-matryca-kompetencji.md` (v0.1). Test następcy jest nadrzędnym filtrem decyzji.

## Stack i decyzje (odstępstwa od SPEC v0.1)

| Obszar | Decyzja | Uwagi |
|---|---|---|
| Hosting i UI | Next.js (App Router) na **Vercel** | Decyzja właściciela, zmienia SPEC sekcja 6 |
| Dane | **Google Sheets przez API** | Arkusz udostępniony tylko kontu serwisowemu i `kontakt@` |
| Pliki | Pilot: linki do Dysku. Później upload do Dysku Współdzielonego | Limit 4,5 MB na żądanie w Vercel |
| Logowanie | Auth.js + Google, tylko `@samorzad.ue.wroc.pl` | Domena sprawdzana po stronie serwera w profilu |
| Dostęp | Jedna bramka `authorize()` (`src/lib/auth/authorize.ts`) | Odmowy trafiają do zakładki `Log` |
| Grywalizacja | Zakładka `Zdarzenia` tylko dopisywana, punkty i seria są pochodne | Brak transakcji w Sheets, więc brak liczników do aktualizacji |

## Role

- `uczestnik`: wiersz w `Członkowie` z rolą `UCZESTNIK`. Może należeć do kilku Komisji, wpisanych po przecinku.
- `reviewer`: Członek Zarządu (`REVIEWER`) lub zastępca (`ZASTEPCA_REVIEWERA`), tylko główna (pierwsza wpisana) Komisja. Członek Zarządu nie jest uczestnikiem.
- `superadmin`: lista w zakładce `Konfiguracja`.

## Uruchomienie lokalne

```bash
npm install --legacy-peer-deps
cp .env.example .env.local   # uzupełnij wartości
npm run setup:sheet -- --superadmin imie@samorzad.ue.wroc.pl
npm run dev
npm test && npm run typecheck
```

## Status

Fazy 1–5 zrobione: schemat arkusza i `authorize()`, questy z grywalizacją, ocenianie, karta rozwoju,
deklaracje i heatmapa, przypomnienia i retencja. Brakuje treści merytorycznych (patrz `[PLACEHOLDER]`
w `src/lib/seed`) oraz quizu wiedzy ogólnej. Etap 5a: silnik modułów nauki (lekcje z arkusza, `/learn`, `/admin/modules`). Wdrożenie, zmienne środowiskowe i utrzymanie: `docs/RUNBOOK.md`.
