(function (global) {
  'use strict';

  const MacroApp = (global.MacroApp = global.MacroApp || {});

  const API_CONFIG = {
    countryCode: 'POL',
    countryName: 'Polska',
    dateRange: '2015:2025',
    perPage: 50,
    timeoutMs: 12000,
    indicators: [
      {
        code: 'BX.GSR.CCIS.ZS',
        name: 'Eksport usług ICT',
        displayName: 'Eksport usług ICT (% eksportu usług)',
        unit: '%',
        sourceLabel: 'IMF Balance of Payments Statistics via World Bank Open Data',
        url: 'https://api.worldbank.org/v2/country/POL/indicator/BX.GSR.CCIS.ZS?format=json&date=2015:2025&per_page=50',
      },
      {
        code: 'NV.IND.MANF.ZS',
        name: 'Przetwórstwo przemysłowe',
        displayName: 'Przetwórstwo przemysłowe (% PKB)',
        unit: '%',
        sourceLabel: 'National Accounts (NSO / World Bank) via World Bank Open Data',
        url: 'https://api.worldbank.org/v2/country/POL/indicator/NV.IND.MANF.ZS?format=json&date=2015:2025&per_page=50',
      },
    ],
  };

  /**
   * Fetches JSON with timeout and clear Polish error messages.
   */
  async function fetchJsonWithTimeout(url, timeoutMs) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs || API_CONFIG.timeoutMs);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Serwer World Bank API zwrócił błąd HTTP ${response.status}.`);
      }

      const payload = await response.json();
      if (!Array.isArray(payload) || payload.length < 2 || !Array.isArray(payload[1])) {
        throw new Error('Otrzymano nieoczekiwaną strukturę odpowiedzi z World Bank API.');
      }

      return {
        meta: payload[0] || {},
        observations: payload[1],
      };
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error('Przekroczono limit czasu oczekiwania na odpowiedź World Bank API.');
      }
      if (err instanceof TypeError) {
        throw new Error(
          'Brak połączenia z World Bank API (żądanie zostało zablokowane przez przeglądarkę lub brak dostępu do sieci).'
        );
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Maps a World Bank observations array into the exact prototype schema:
   * { data, wskaznik, wartosc, jednostka }.
   */
  function transformObservations(observations, indicatorConfig) {
    return observations
      .filter((item) => item && item.date)
      .map((item) => ({
        data: String(item.date).trim(),
        wskaznik: indicatorConfig.name,
        wartosc:
          item.value === null || item.value === undefined ? null : Number(item.value),
        jednostka: indicatorConfig.unit,
      }));
  }

  /**
   * Fetches both Poland macroeconomic indicators directly in the browser
   * and returns the normalized dataset compatible with the Zadanie 1 chart module.
   */
  async function fetchPolandMacroData() {
    const results = await Promise.all(
      API_CONFIG.indicators.map(async (indCfg) => {
        const { meta, observations } = await fetchJsonWithTimeout(
          indCfg.url,
          API_CONFIG.timeoutMs
        );
        const records = transformObservations(observations, indCfg);
        return { indCfg, meta, records };
      })
    );

    const allRecords = [];
    const lastUpdatedSet = new Set();

    results.forEach(({ meta, records }) => {
      allRecords.push(...records);
      if (meta && meta.lastupdated) {
        lastUpdatedSet.add(meta.lastupdated);
      }
    });

    if (allRecords.length === 0) {
      throw new Error('API nie zwróciło żadnych obserwacji dla wybranego kraju i okresu.');
    }

    const lastUpdated = Array.from(lastUpdatedSet).sort().pop() || 'brak danych';

    return MacroApp.Importer.normalizeRecords(allRecords, {
      source: 'World Bank Open Data API v2',
      country: API_CONFIG.countryName,
      countryCode: API_CONFIG.countryCode,
      dateRange: API_CONFIG.dateRange,
      lastUpdated,
      fetchedAt: new Date().toISOString(),
      endpoints: API_CONFIG.indicators.map((i) => ({
        code: i.code,
        name: i.name,
        displayName: i.displayName,
        unit: i.unit,
        sourceLabel: i.sourceLabel,
        url: i.url,
      })),
    });
  }

  MacroApp.Api = {
    API_CONFIG,
    transformObservations,
    fetchPolandMacroData,
  };
})(window);
