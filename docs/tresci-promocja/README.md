# Treści questów Promocji: szkic do zatwierdzenia

Pięć zadań i rubryki do nich czekają na zatwierdzenie przez Alicję Rózik. Wszystkie wydarzenia w poleceniach są zmyślone.

## Co sprawdzić

1. **Polecenia** (`Questy.tsv`): czy zadania brzmią jak praca, którą Komisja naprawdę robi. Można podmienić zmyślone wydarzenia na inne.
2. **Rubryki** (`Rubryki.tsv`): czy opisy poziomów 1, 2 i 3 pozwalają ocenić pracę bez zgadywania. Opisy do P-A pochodzą ze specyfikacji, pozostałe to nowy szkic.
3. **P-A**: czy zasady logo wystarczą. Pochodzą z księgi znaku na stronie Samorządu, a polecenie do niej linkuje.
4. **P-C**: czy lista wymogów druku (format, spady, marginesy, kolory, rozdzielczość, typ pliku) zgadza się z wymaganiami drukarni, z której korzysta Samorząd.
5. **Przykłady**: 1–2 opublikowane prace Samorządu do każdego zadania. Wpisuje się je w zakładce `Przykłady` (`quest_id`, `opis`, `link_lub_file_id`). Uczestnik zobaczy je po ocenie.

## Czas zadań

Cztery aktywne zadania zajmują razem 40 minut: P-A 15, P-B 10, P-D 10, P-E 5. P-C (materiał do druku) jest na czas pilotażu wyłączone (`aktywny` = FALSE), więc kompetencja „Materiały do druku” nie zostanie zmierzona. Uwagi do P-C przydadzą się po pilotażu.

## Jak wkleić do arkusza

1. Zrób kopię arkusza (Plik → Utwórz kopię).
2. Sprawdź, czy w zakładkach `Questy` i `Rubryki` nie ma treści, które ktoś już poprawił. Wklejenie je nadpisze.
3. Otwórz plik `.tsv` w Notatniku, zaznacz wszystko, skopiuj i wklej w komórkę A2 zakładki o tej samej nazwie.
4. Sprawdź, czy każde polecenie zmieściło się w jednej komórce kolumny `polecenie`. Jeśli rozlało się na kilka wierszy, cofnij (Ctrl+Z) i zaimportuj plik przez Plik → Importuj do nowej zakładki.

Nie zmieniaj `id` zadań ani `kryterium_id`: są z nimi powiązane zgłoszenia i oceny.
