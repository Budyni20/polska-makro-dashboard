# Dashboard makroekonomiczny: Usługi ICT a przetwórstwo przemysłowe w Polsce (2015–2025)

Publiczny dashboard makroekonomiczny odpowiadający na pytanie:
**„Czy Polska przestawia się z fabryk na usługi cyfrowe? Jak zmieniały się eksport usług ICT (% eksportu usług) oraz udział przetwórstwa przemysłowego w PKB Polski w latach 2015–2025?”**

- **Live Dashboard (Zadanie 3 – World Bank API):** https://budyni20.github.io/polska-makro-dashboard/
- **Zachowany prototyp (Zadanie 1 – import CSV/XLS/XLSX):** https://budyni20.github.io/polska-makro-dashboard/prototype.html
- **Kolekcja Postmana (Zadanie 2 – testy i przykłady):** [`postman/polska-ict-przemysl-worldbank-api.postman_collection.json`](postman/polska-ict-przemysl-worldbank-api.postman_collection.json)
- **Dokumentacja API i porównanie arkusza z API:** [`docs/API_I_POROWNANIE.md`](docs/API_I_POROWNANIE.md)

---

## Realizacja zadań

### Zadanie 1 — Prototyp wykresów na danych z Excela / CSV
- Pliki danych w `data/`:
  - [`data/proba.csv`](data/proba.csv) oraz [`data/proba.xlsx`](data/proba.xlsx) — dokładna próbka testowa z treści zadania (2023–2025, brak wartości dla bezrobocia w 2024 r.).
  - [`data/polska_ict_przemysl_2015_2025.csv`](data/polska_ict_przemysl_2015_2025.csv) oraz [`data/polska_ict_przemysl_2015_2025.xlsx`](data/polska_ict_przemysl_2015_2025.xlsx) — rzeczywiste dane dla Polski (2015–2025), opis źródeł w [`data/ZRODLA.md`](data/ZRODLA.md).
- Oddzielone moduły:
  - [`src/importer.js`](src/importer.js) — odczyt lokalnych plików CSV (separator `,` lub `;`), XLS i XLSX (pierwszy arkusz przez SheetJS), walidacja wymaganych kolumn (`data`, `wskaznik`, `wartosc`, `jednostka`) z czytelnym komunikatem błędu, zachowanie pustych wartości jako `null`, sortowanie po dacie.
  - [`src/charts.js`](src/charts.js) — rysowanie osobnego wykresu liniowego dla każdego wskaźnika (`spanGaps: false` dla luk), wspólny filtr lat, podpisy osi i jednostek.
  - [`prototype.html`](prototype.html) + [`src/prototype.js`](src/prototype.js) — zachowana w repozytorium aplikacja prototypowa z przyciskiem **„Wybierz plik”**.

### Zadanie 2 — Publiczne API i testy w Postmanie
- Publiczne API bez prywatnego klucza z obsługą CORS (`Access-Control-Allow-Origin: *`):
  - Eksport usług ICT: `https://api.worldbank.org/v2/country/POL/indicator/BX.GSR.CCIS.ZS?format=json&date=2015:2025&per_page=50`
  - Przetwórstwo przemysłowe (% PKB): `https://api.worldbank.org/v2/country/POL/indicator/NV.IND.MANF.ZS?format=json&date=2015:2025&per_page=50`
- Kolekcja [`postman/polska-ict-przemysl-worldbank-api.postman_collection.json`](postman/polska-ict-przemysl-worldbank-api.postman_collection.json) (Postman v2.1) zawiera:
  - 4 udokumentowane żądania (2 serie danych + 2 endpointy metadanych/definicji),
  - opisy parametrów zapytania oraz pól odpowiedzi JSON,
  - zapisane rzeczywiste przykładowe odpowiedzi (`200 OK`),
  - testy `pm.test` (status HTTP 200, nagłówki JSON i CORS, struktura 2-elementowej tablicy, typy i zakresy pól, zgodność obserwacji referencyjnej 2024 r.).
- Weryfikacja automatyczna (w tym porównanie 22/22 obserwacji arkusza z żywym API):
  ```bash
  python tests/verify_postman_collection.py
  ```

### Zadanie 3 — Podmiana źródła na API, obliczenia klienta i publikacja
- Adapter API [`src/api.js`](src/api.js) pobiera dane bezpośrednio w przeglądarce (`fetch`) i mapuje je do dokładnie tych samych pól co prototyp: `{ data, wskaznik, wartosc, jednostka }`.
- Moduł obliczeń po stronie klienta [`src/analytics.js`](src/analytics.js) liczy **zmianę rok do roku (r/r) w punktach procentowych (p.p.)**, dobierając zawsze obserwację dokładnie z poprzedniego roku (`t - 1`):
  $$\Delta \text{p.p.}(t) = x(t) - x(t - 1)$$
  oraz przelicza po każdej zmianie filtra lat zmianę skumulowaną w zakresie, średnią, minimum i maksimum.

#### Ręczna weryfikacja obliczenia klienta
| Wskaźnik | Rok `t - 1` | Rok `t` | Obliczenie ręczne | Wynik aplikacji |
|---|---:|---:|---:|---:|
| Eksport usług ICT | 2023: `15,4866%` (`15,49%`) | 2024: `16,7154%` (`16,72%`) | `16,7154 − 15,4866 = +1,2288` → **`+1,23 p.p.`** | **`+1,23 p.p.`** |
| Przetwórstwo przemysłowe | 2023: `17,4579%` (`17,46%`) | 2024: `15,3997%` (`15,40%`) | `15,3997 − 17,4579 = −2,0582` → **`−2,06 p.p.`** | **`−2,06 p.p.`** |

#### Stany interfejsu i test błędu API
- **Ładowanie:** spinner i komunikat podczas pobierania danych z API.
- **Pusty zakres:** wybór `Rok od > Rok do` wyświetla osobny komunikat z przyciskiem „Przywróć pełny zakres (2015–2025)”.
- **Błąd API:** zablokowanie domeny `api.worldbank.org` w DevTools (zakładka *Network → Block request domain*) powoduje wyświetlenie komunikatu błędu połączenia wraz z przyciskiem **„Ponów próbę”**.

---

## Struktura repozytorium

```text
polska-makro-dashboard/
├── index.html                                                # Finalny dashboard (Zadanie 3 – World Bank API)
├── prototype.html                                            # Zachowany prototyp importu plików (Zadanie 1)
├── styles.css                                                # Wspólne style interfejsu
├── src/
│   ├── importer.js                                           # Import CSV (, / ;), XLS, XLSX (1. arkusz) i walidacja
│   ├── api.js                                                # Adapter World Bank API v2 -> schemat prototypu
│   ├── analytics.js                                          # Obliczenia klienta (zmiana r/r w p.p., statystyki zakresu)
│   ├── charts.js                                             # Moduł wykresów Chart.js (spanGaps: false)
│   ├── prototype.js                                          # Kontroler widoku prototypu (Zadanie 1)
│   └── app.js                                                # Kontroler głównego dashboardu (Zadanie 3)
├── data/
│   ├── proba.csv                                             # Próbka testowa z zadania (UTF-8)
│   ├── proba.xlsx                                            # Próbka testowa w formacie Excel
│   ├── polska_ict_przemysl_2015_2025.csv                     # Dane dla Polski 2015–2025 (CSV)
│   ├── polska_ict_przemysl_2015_2025.xlsx                    # Dane dla Polski 2015–2025 (XLSX)
│   └── ZRODLA.md                                             # Opis źródeł danych
├── postman/
│   └── polska-ict-przemysl-worldbank-api.postman_collection.json # Eksport kolekcji Postmana v2.1 z testami i przykładami
├── docs/
│   └── API_I_POROWNANIE.md                                   # Dokumentacja API, CORS i porównanie z arkuszem
├── tests/
│   └── verify_postman_collection.py                          # Skrypt weryfikujący kolekcję Postmana i spójność danych
└── README.md
```
