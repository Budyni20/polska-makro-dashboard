(function (global) {
  'use strict';

  const MacroApp = (global.MacroApp = global.MacroApp || {});

  const REQUIRED_COLUMNS = ['data', 'wskaznik', 'wartosc', 'jednostka'];

  /**
   * Normalizes column header names (lowercase, trimmed, strips Polish diacritics).
   */
  function normalizeHeader(value) {
    return String(value == null ? '' : value)
      .replace(/^\uFEFF/, '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ł/g, 'l');
  }

  /**
   * Detects whether a CSV header line uses semicolon or comma as delimiter.
   */
  function detectCsvDelimiter(text) {
    const firstNonEmptyLine = text
      .split(/\r?\n/)
      .find((line) => line.trim().length > 0);
    if (!firstNonEmptyLine) {
      return ',';
    }
    let commas = 0;
    let semicolons = 0;
    let inQuotes = false;
    for (let i = 0; i < firstNonEmptyLine.length; i += 1) {
      const ch = firstNonEmptyLine[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (!inQuotes) {
        if (ch === ',') commas += 1;
        if (ch === ';') semicolons += 1;
      }
    }
    return semicolons > commas ? ';' : ',';
  }

  /**
   * RFC-4180 compliant CSV parser supporting comma or semicolon delimiters.
   */
  function parseCsvText(rawText) {
    const text = String(rawText || '').replace(/^\uFEFF/, '');
    const delimiter = detectCsvDelimiter(text);
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i += 1) {
      const ch = text[i];
      const next = text[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          field += '"';
          i += 1;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        row.push(field);
        field = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
        i += 1;
      } else if (ch === '\n' || ch === '\r') {
        row.push(field);
        rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }

    if (field.length > 0 || row.length > 0) {
      row.push(field);
      rows.push(row);
    }

    return {
      rows: rows.filter((r) => r.some((cell) => String(cell).trim() !== '')),
      delimiter,
    };
  }

  /**
   * Parses a numeric observation value; empty values remain null (missing data).
   */
  function parseNumericValue(rawVal, rowIndex) {
    if (rawVal === null || rawVal === undefined) {
      return null;
    }
    if (typeof rawVal === 'number') {
      return Number.isFinite(rawVal) ? rawVal : null;
    }
    const cleaned = String(rawVal).trim();
    if (cleaned === '' || cleaned === '-' || cleaned.toLowerCase() === 'null' || cleaned.toLowerCase() === 'na') {
      return null;
    }
    const normalized = cleaned.replace(/\s+/g, '').replace(',', '.');
    const parsed = Number(normalized);
    if (!Number.isFinite(parsed)) {
      throw new Error(
        `Nieprawidłowa wartość liczbowa „${cleaned}” w wierszu ${rowIndex}. Puste komórki pozostaw puste, a liczby zapisuj w formacie np. 5.2 lub 5,2.`
      );
    }
    return parsed;
  }

  /**
   * Compares date values chronologically (handles numeric years and ISO dates).
   */
  function compareDates(a, b) {
    const numA = Number(a);
    const numB = Number(b);
    if (Number.isFinite(numA) && Number.isFinite(numB)) {
      return numA - numB;
    }
    return String(a).localeCompare(String(b), 'pl');
  }

  /**
   * Converts raw 2D table rows into validated records.
   */
  function parseTableRows(rows, meta) {
    if (!Array.isArray(rows) || rows.length === 0) {
      throw new Error('Plik jest pusty — nie znaleziono nagłówków ani danych.');
    }

    const headerRow = rows[0].map(normalizeHeader);
    const colIndex = {};
    headerRow.forEach((name, idx) => {
      if (name && colIndex[name] === undefined) {
        colIndex[name] = idx;
      }
    });

    const missing = REQUIRED_COLUMNS.filter((col) => colIndex[col] === undefined);
    if (missing.length > 0) {
      throw new Error(
        `Brak wymaganej kolumny w pliku: ${missing.join(', ')}. Wymagane nagłówki to: data, wskaznik, wartosc, jednostka.`
      );
    }

    const records = [];
    for (let i = 1; i < rows.length; i += 1) {
      const r = rows[i];
      if (!r || r.every((cell) => String(cell == null ? '' : cell).trim() === '')) {
        continue;
      }
      const rawDate = r[colIndex.data];
      const rawIndicator = r[colIndex.wskaznik];
      const rawValue = r[colIndex.wartosc];
      const rawUnit = r[colIndex.jednostka];

      const dateStr = String(rawDate == null ? '' : rawDate).trim();
      const indicatorStr = String(rawIndicator == null ? '' : rawIndicator).trim();
      const unitStr = String(rawUnit == null ? '' : rawUnit).trim();

      if (!dateStr || !indicatorStr) {
        continue;
      }

      const numericValue = parseNumericValue(rawValue, i + 1);
      records.push({
        data: dateStr,
        wskaznik: indicatorStr,
        wartosc: numericValue,
        jednostka: unitStr,
      });
    }

    if (records.length === 0) {
      throw new Error('Plik zawiera nagłówki, ale nie zawiera żadnych wierszy z obserwacjami.');
    }

    return normalizeRecords(records, meta);
  }

  /**
   * Normalizes, sorts chronologically, and indexes records in the canonical schema:
   * { data, wskaznik, wartosc, jednostka }.
   */
  function normalizeRecords(rawRecords, meta) {
    const records = rawRecords
      .map((rec) => ({
        data: String(rec.data).trim(),
        wskaznik: String(rec.wskaznik).trim(),
        wartosc:
          rec.wartosc === null || rec.wartosc === undefined || rec.wartosc === ''
            ? null
            : Number(rec.wartosc),
        jednostka: String(rec.jednostka == null ? '' : rec.jednostka).trim(),
      }))
      .sort((a, b) => compareDates(a.data, b.data));

    const yearSet = new Set();
    const indicatorOrder = [];
    const seriesByIndicator = {};

    records.forEach((rec) => {
      yearSet.add(rec.data);
      if (!seriesByIndicator[rec.wskaznik]) {
        indicatorOrder.push(rec.wskaznik);
        seriesByIndicator[rec.wskaznik] = {
          name: rec.wskaznik,
          unit: rec.jednostka || '%',
          byDate: new Map(),
          records: [],
        };
      }
      if (rec.jednostka && !seriesByIndicator[rec.wskaznik].unit) {
        seriesByIndicator[rec.wskaznik].unit = rec.jednostka;
      }
      seriesByIndicator[rec.wskaznik].byDate.set(rec.data, rec.wartosc);
      seriesByIndicator[rec.wskaznik].records.push(rec);
    });

    const years = Array.from(yearSet).sort(compareDates);

    return {
      records,
      indicators: indicatorOrder,
      years,
      seriesByIndicator,
      meta: meta || {},
    };
  }

  /**
   * Reads a local CSV, XLS, or XLSX file in the browser.
   * For Excel files, reads strictly the first worksheet.
   */
  async function parseFile(file) {
    if (!file) {
      throw new Error('Nie wybrano żadnego pliku.');
    }
    const fileName = file.name || 'plik';
    const ext = fileName.split('.').pop().toLowerCase();

    if (ext === 'csv') {
      const text = await file.text();
      const { rows, delimiter } = parseCsvText(text);
      return parseTableRows(rows, {
        fileName,
        format: 'CSV',
        delimiter: delimiter === ';' ? 'średnik (;)' : 'przecinek (,)',
      });
    }

    if (ext === 'xlsx' || ext === 'xls') {
      if (typeof global.XLSX === 'undefined') {
        throw new Error(
          'Biblioteka SheetJS (XLSX) nie została załadowana. Sprawdź połączenie z internetem i odśwież stronę.'
        );
      }
      const buffer = await file.arrayBuffer();
      const workbook = global.XLSX.read(buffer, { type: 'array' });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        throw new Error('Plik Excel nie zawiera żadnego arkusza.');
      }
      const firstSheet = workbook.Sheets[firstSheetName];
      const rows = global.XLSX.utils.sheet_to_json(firstSheet, {
        header: 1,
        defval: '',
        raw: true,
      });
      return parseTableRows(rows, {
        fileName,
        format: ext.toUpperCase(),
        sheetName: firstSheetName,
      });
    }

    throw new Error(
      `Nieobsługiwany format pliku (.${ext}). Wybierz plik CSV, XLS lub XLSX.`
    );
  }

  MacroApp.Importer = {
    REQUIRED_COLUMNS,
    parseCsvText,
    parseTableRows,
    normalizeRecords,
    parseFile,
    compareDates,
  };
})(window);
