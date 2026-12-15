# Szablon pierwszego modułu

Pliki `.tsv` wklejasz do arkusza **bez wiersza nagłówków** (nagłówki już są po kliknięciu „Przygotuj zakładki"):

| Plik | Zakładka | Gdzie wkleić |
|---|---|---|
| `Moduly.tsv` | Moduły | komórka A2 |
| `Lekcje.tsv` | Lekcje | komórka A2 |
| `Kroki.tsv` | Kroki | komórka A2 |

Otwórz plik w Notatniku, zaznacz wszystko (Ctrl+A), skopiuj, kliknij komórkę A2 w zakładce i wklej (Ctrl+V).

Moduł jest **szkicem** (`aktywny` = FALSE): uczestnicy go nie widzą, a Ty oglądasz go na `/admin/modules` (Podgląd).

1. Zmień `id` (np. SZABLON na REGULAMIN) w **trzech** zakładkach, tak żeby `moduł_id` i `lekcja_id` nadal się zgadzały. `id` lekcji muszą być unikalne w całym arkuszu.
2. Zastąp `[PLACEHOLDER — ...]` prawdziwą treścią.
3. Sprawdź na `/admin/modules`: błędy i podgląd.
4. Ustaw `aktywny` na TRUE w zakładce Moduły **i** Lekcje, kiedy chcesz opublikować.

Opis kolumn i typów kroków: `docs/RUNBOOK.md`, sekcja 6a.
