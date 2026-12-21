# Źródła danych (Zadanie 1)

## Pytanie badawcze
**Czy Polska przestawia się z fabryk na usługi cyfrowe? Jak zmieniały się eksport usług ICT i udział przetwórstwa przemysłowego w gospodarce Polski w latach 2015–2025?**

## Zakres zbioru
- **Kraj:** Polska (`POL` / `PL`)
- **Okres:** 2015–2025 (11 rocznych obserwacji dla każdego wskaźnika)
- **Częstotliwość:** roczna (jednakowa dla obu szeregów czasowych)
- **Struktura kolumn:** `data`, `wskaznik`, `wartosc`, `jednostka`

## Wybrane wskaźniki

| Wskaźnik w arkuszu | Kod World Bank | Oficjalna nazwa | Jednostka | Częstotliwość | Źródło pierwotne |
|---|---|---|---|---|---|
| `Eksport usług ICT` | `BX.GSR.CCIS.ZS` | ICT service exports (% of service exports, BoP) | `%` | Roczna | IMF Balance of Payments Statistics Yearbook via World Bank Open Data |
| `Przetwórstwo przemysłowe` | `NV.IND.MANF.ZS` | Manufacturing, value added (% of GDP) | `%` | Roczna | National Statistical Offices / Central Banks / World Bank National Accounts |

## Pliki w katalogu `data/`
- `proba.csv` / `proba.xlsx` – fikcyjna próbka testowa z treści zadania (2023–2025, w tym brak danych dla bezrobocia w 2024 r.).
- `polska_ict_przemysl_2015_2025.csv` / `polska_ict_przemysl_2015_2025.xlsx` – rzeczywiste dane makroekonomiczne dla Polski (2015–2025), pobrane z World Bank Open Data (ostatnia aktualizacja bazy WDI: `2026-12-16`).

## Linki źródłowe
- World Bank – Eksport usług ICT (Polska): https://data.worldbank.org/indicator/BX.GSR.CCIS.ZS?locations=PL
- World Bank – Przetwórstwo przemysłowe % PKB (Polska): https://data.worldbank.org/indicator/NV.IND.MANF.ZS?locations=PL
- World Bank API v2 (dokumentacja): https://datahelpdesk.worldbank.org/knowledgebase/articles/889392-about-the-indicators-api-documentation
