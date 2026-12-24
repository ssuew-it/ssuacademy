# Treści questów Promocji

Repo jest publiczne, więc są tu tylko zasady. Treści leżą w arkuszu, w zakładkach `Questy`, `Rubryki` i `Scenariusze`.

## Jak działa losowanie

- Każdy quest ma własną pulę w zakładce `Scenariusze`. Aplikacja losuje wariant, gdy uczestnik pierwszy raz otworzy zadanie, i zapamiętuje go (zdarzenie `SCENARIO`, 0 punktów).
- Warianty rozdaje po równo i stara się nie dać jednej osobie dwa razy tego samego projektu. Decyduje kolumna `projekt`, więc warianty jednego projektu muszą mieć tam identyczną wartość.
- `wiadomość` widzi uczestnik, a `notatka_dla_oceniających` tylko osoba oceniająca.
- `aktywny` = FALSE wyłącza wariant z losowania. Kto już go dostał, zachowuje go. Nie kasuj wierszy i nie zmieniaj `id`.
- Bez zakładki `Scenariusze` questy pokazują samo polecenie.

## Jak wkleić treści

1. Zrób kopię arkusza (Plik → Utwórz kopię).
2. Najpierw zaimportuj `Scenariusze.tsv` (Plik → Importuj → Wstaw nowe arkusze) i nazwij kartę `Scenariusze`. Wyłącz przy tym konwersję tekstu na liczby i daty.
3. Sprawdź, czy nikt nie poprawił treści w `Questy` i `Rubryki`, bo wklejenie je nadpisze. Potem podmień je od komórki A2. Te pliki nie mają nagłówków.
4. Nie zmieniaj `id` zadań ani `kryterium_id`: są z nimi powiązane zgłoszenia i oceny.

## Co sprawdza Komisja

1. Czy wiadomości brzmią jak praca, którą naprawdę robi.
2. Czy opisy poziomów 1, 2 i 3 pozwalają ocenić pracę bez zgadywania.
3. Przykłady: 1–2 opublikowane prace do każdego zadania w zakładce `Przykłady`. Uczestnik zobaczy je po ocenie.

Cztery aktywne zadania zajmują 40 minut: P-A 15, P-B 10, P-D 10, P-E 5. P-C (materiał do druku) jest na czas pilotażu wyłączone.
