# Dokumentacja API, testy i porównanie danych (Zadanie 2)

## 1. Wybrane publiczne API
- **Dostawca:** World Bank Open Data API v2 (`https://api.worldbank.org/v2`)
- **Uwierzytelnianie:** Brak (nie wymaga prywatnego klucza API)
- **Dostępność z przeglądarki (CORS):** Nagłówek `Access-Control-Allow-Origin: *` potwierdzony dla żądań z `Origin: https://budyni20.github.io`
- **Kolekcja Postmana (eksport v2.1):** [`postman/polska-ict-przemysl-worldbank-api.postman_collection.json`](../postman/polska-ict-przemysl-worldbank-api.postman_collection.json)

## 2. Adresy żądań i parametry

| Nr | Cel żądania | Metoda i URL |
|---|---|---|
| 1 | Eksport usług ICT (Polska, 2015–2025) | `GET https://api.worldbank.org/v2/country/POL/indicator/BX.GSR.CCIS.ZS?format=json&date=2015:2025&per_page=50` |
| 2 | Przetwórstwo przemysłowe % PKB (Polska, 2015–2025) | `GET https://api.worldbank.org/v2/country/POL/indicator/NV.IND.MANF.ZS?format=json&date=2015:2025&per_page=50` |
| 3 | Metadane i definicja eksportu usług ICT | `GET https://api.worldbank.org/v2/indicator/BX.GSR.CCIS.ZS?format=json` |
| 4 | Metadane i definicja przetwórstwa przemysłowego | `GET https://api.worldbank.org/v2/indicator/NV.IND.MANF.ZS?format=json` |

### Opis parametrów
- `country` (parametr ścieżki): `POL` — kod ISO-3 Polski.
- `indicator` (parametr ścieżki): `BX.GSR.CCIS.ZS` (eksport usług ICT) lub `NV.IND.MANF.ZS` (przetwórstwo przemysłowe % PKB).
- `format=json` (parametr query): wymusza odpowiedź w formacie JSON zamiast domyślnego XML.
- `date=2015:2025` (parametr query): przedział lat zgodny z arkuszem z Zadania 1.
- `per_page=50` (parametr query): liczba rekordów na stronie; dla 11 lat gwarantuje `pages: 1`.

## 3. Definicje wskaźników, jednostki i częstotliwość

| Wskaźnik | Kod API | Definicja (World Bank / IMF / Rachunki Narodowe) | Jednostka | Częstotliwość | Ostatnia aktualizacja (`lastupdated`) |
|---|---|---|---|---|---|
| Eksport usług ICT | `BX.GSR.CCIS.ZS` | Udział eksportu usług informatycznych, telekomunikacyjnych i informacyjnych w łącznym eksporcie usług według bilansu płatniczego (BoP; źródło: IMF Balance of Payments Statistics Yearbook). | `%` (eksportu usług) | Roczna | `2026-12-16` |
| Przetwórstwo przemysłowe | `NV.IND.MANF.ZS` | Wartość dodana sekcji C wg ISIC Rev. 3 (przetwórstwo przemysłowe) jako odsetek Produktu Krajowego Brutto (źródło: urzędy statystyczne, banki centralne i World Bank National Accounts). | `%` (PKB) | Roczna | `2026-12-16` |

## 4. Opis pól odpowiedzi JSON
API World Bank zwraca 2-elementową tablicę JSON `[metadane, obserwacje]`:

- **`[0]` (metadane):** `page`, `pages`, `per_page`, `total`, `sourceid`, `lastupdated`.
- **`[1][]` (obserwacje):**
  - `indicator.id` (`string`) – kod wskaźnika (`"BX.GSR.CCIS.ZS"` / `"NV.IND.MANF.ZS"`)
  - `indicator.value` (`string`) – oficjalna nazwa wskaźnika
  - `country.id` (`string`) – `"PL"`, `country.value` – `"Poland"`, `countryiso3code` – `"POL"`
  - `date` (`string`) – rok obserwacji (`"2015"`–`"2025"`)
  - `value` (`number | null`) – wartość wskaźnika w `%`

## 5. Testy w kolekcji Postmana
Dla każdego żądania danych dodano testy automatyczne (`pm.test`):
1. **Status HTTP:** `pm.response.to.have.status(200)`.
2. **Nagłówki i CORS:** `Content-Type` zawiera `application/json` oraz `Access-Control-Allow-Origin === "*"`.
3. **Struktura odpowiedzi:** 2-elementowa tablica `[metadane, obserwacje]`, obecność kluczy `page`, `pages`, `per_page`, `total`, `lastupdated`, dokładnie 11 obserwacji dla lat 2015–2025.
4. **Typy pól i spójność identyfikatorów:** `indicator.id`, `countryiso3code === "POL"`, `date` zgodne z `/^\d{4}$/` w przedziale `2015..2025`, `value` jest liczbą lub `null`.
5. **Zakres wartości i obserwacja referencyjna (2024 r.):** eksport usług ICT w `[0, 60]` % (2024: ~`16.72%`), przetwórstwo przemysłowe w `[0, 50]` % (2024: ~`15.40%`).

## 6. Porównanie wspólnych obserwacji: arkusz (`data/polska_ict_przemysl_2015_2025.xlsx`) vs API

| Rok | Wskaźnik | Arkusz (XLSX/CSV) | API (wartość surowa) | Różnica | Jednostka | Data aktualizacji |
|---|---|---:|---:|---:|---|---|
| 2020 | Eksport usług ICT | `14.1493 %` | `14.1493290101774 %` | `-0.00003 p.p.` (zaokrąglenie) | `%` | `2026-12-16` |
| 2023 | Eksport usług ICT | `15.4866 %` | `15.486615880834 %` | `-0.00002 p.p.` (zaokrąglenie) | `%` | `2026-12-16` |
| 2024 | Eksport usług ICT | `16.7154 %` | `16.7154136164601 %` | `-0.00001 p.p.` (zaokrąglenie) | `%` | `2026-12-16` |
| 2025 | Eksport usług ICT | `16.9985 %` | `16.9984721337152 %` | `+0.00003 p.p.` (zaokrąglenie) | `%` | `2026-12-16` |
| 2020 | Przetwórstwo przemysłowe | `16.2084 %` | `16.2083685829628 %` | `+0.00003 p.p.` (zaokrąglenie) | `%` | `2026-12-16` |
| 2023 | Przetwórstwo przemysłowe | `17.4579 %` | `17.4578672165103 %` | `+0.00003 p.p.` (zaokrąglenie) | `%` | `2026-12-16` |
| 2024 | Przetwórstwo przemysłowe | `15.3997 %` | `15.3997063929968 %` | `-0.00001 p.p.` (zaokrąglenie) | `%` | `2026-12-16` |
| 2025 | Przetwórstwo przemysłowe | `14.8541 %` | `14.8540606641375 %` | `+0.00004 p.p.` (zaokrąglenie) | `%` | `2026-12-16` |

**Wniosek z porównania:** Wszystkie 22 obserwacje (2015–2025) w arkuszu i w API są spójne w granicach zaokrąglenia do 4 miejsc po przecinku (jednakowe definicje IMF BoP / ISIC Rev. 3, jednostka `%`, częstotliwość roczna oraz data aktualizacji `2026-12-16`). Warto pamiętać o różnym mianowniku obu udziałów: eksport usług ICT mierzony jest jako `%` *całego eksportu usług*, natomiast przetwórstwo przemysłowe jako `%` *PKB* — dlatego oba szeregi przedstawiane są na dwóch osobnych wykresach z wyraźnie podpisanymi osiami.
