(function (global) {
  'use strict';

  const MacroApp = (global.MacroApp = global.MacroApp || {});

  let currentDataset = null;

  const els = {
    fileInput: document.getElementById('fileInput'),
    fileMeta: document.getElementById('fileMeta'),
    errorBanner: document.getElementById('errorBanner'),
    errorText: document.getElementById('errorText'),
    emptyBanner: document.getElementById('emptyBanner'),
    emptyText: document.getElementById('emptyText'),
    resetFilterBtn: document.getElementById('resetFilterBtn'),
    filterCard: document.getElementById('filterCard'),
    yearFrom: document.getElementById('yearFrom'),
    yearTo: document.getElementById('yearTo'),
    chartsContainer: document.getElementById('chartsContainer'),
    previewCard: document.getElementById('previewCard'),
    previewTableBody: document.getElementById('previewTableBody'),
    initialHint: document.getElementById('initialHint'),
  };

  function showError(message) {
    els.errorText.textContent = message;
    els.errorBanner.classList.remove('hidden');
    els.emptyBanner.classList.add('hidden');
  }

  function clearErrors() {
    els.errorBanner.classList.add('hidden');
    els.emptyBanner.classList.add('hidden');
  }

  function populateYearSelects(years) {
    els.yearFrom.innerHTML = '';
    els.yearTo.innerHTML = '';
    years.forEach((y) => {
      const optFrom = document.createElement('option');
      optFrom.value = y;
      optFrom.textContent = y;
      els.yearFrom.appendChild(optFrom);

      const optTo = document.createElement('option');
      optTo.value = y;
      optTo.textContent = y;
      els.yearTo.appendChild(optTo);
    });
    if (years.length > 0) {
      els.yearFrom.value = years[0];
      els.yearTo.value = years[years.length - 1];
    }
  }

  function renderPreviewTable(dataset, filteredYears) {
    const filteredSet = new Set(filteredYears);
    const rows = dataset.records.filter((r) => filteredSet.has(r.data));
    els.previewTableBody.innerHTML = '';

    rows.forEach((rec) => {
      const tr = document.createElement('tr');
      const valCell =
        rec.wartosc === null
          ? '<span class="val-missing">brak danych (puste)</span>'
          : MacroApp.Charts.formatNumberPL(rec.wartosc, 4);

      tr.innerHTML = `
        <td>${escapeHtml(rec.data)}</td>
        <td>${escapeHtml(rec.wskaznik)}</td>
        <td>${valCell}</td>
        <td>${escapeHtml(rec.jednostka)}</td>
      `;
      els.previewTableBody.appendChild(tr);
    });
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderChartsForCurrentRange() {
    if (!currentDataset) return;
    clearErrors();

    const startYear = els.yearFrom.value;
    const endYear = els.yearTo.value;

    if (MacroApp.Importer.compareDates(startYear, endYear) > 0) {
      MacroApp.Charts.destroyAll();
      els.chartsContainer.innerHTML = '';
      els.previewCard.classList.add('hidden');
      els.emptyText.textContent = `Wybrany zakres (${startYear}–${endYear}) jest pusty — rok początkowy jest późniejszy niż rok końcowy.`;
      els.emptyBanner.classList.remove('hidden');
      return;
    }

    const filteredYears = MacroApp.Charts.filterYears(
      currentDataset.years,
      startYear,
      endYear
    );

    if (filteredYears.length === 0) {
      MacroApp.Charts.destroyAll();
      els.chartsContainer.innerHTML = '';
      els.previewCard.classList.add('hidden');
      els.emptyText.textContent = `Brak obserwacji w wybranym zakresie lat (${startYear}–${endYear}).`;
      els.emptyBanner.classList.remove('hidden');
      return;
    }

    MacroApp.Charts.destroyAll();
    els.chartsContainer.innerHTML = '';

    // Render one dedicated line chart per indicator (first two primary indicators, or all present)
    currentDataset.indicators.forEach((indName, idx) => {
      const series = currentDataset.seriesByIndicator[indName];
      const values = filteredYears.map((y) =>
        series.byDate.has(y) ? series.byDate.get(y) : null
      );
      const missingCount = values.filter((v) => v === null).length;

      const card = document.createElement('article');
      card.className = 'card';

      const canvasId = `proto-chart-${idx}`;
      const badgeClass = idx === 0 ? 'inflation' : idx === 1 ? 'unemployment' : 'neutral';

      card.innerHTML = `
        <div class="chart-card-header">
          <h2 class="chart-card-title">${escapeHtml(indName)}</h2>
          <span class="chart-badge ${badgeClass}">Jednostka: ${escapeHtml(series.unit || 'brak')}</span>
        </div>
        <p class="chart-subtitle">
          Zakres: ${escapeHtml(filteredYears[0])}–${escapeHtml(filteredYears[filteredYears.length - 1])}
          ${missingCount > 0 ? ` · Braki danych: ${missingCount} (wyświetlane jako przerwa na wykresie)` : ' · Kompletna seria danych'}
        </p>
        <div class="chart-wrap">
          <canvas id="${canvasId}" aria-label="Wykres liniowy wskaźnika ${escapeHtml(indName)}"></canvas>
        </div>
        <div class="chart-footnote">
          <span>Oś X: Rok · Oś Y: ${escapeHtml(indName)} [${escapeHtml(series.unit || '-')}]</span>
          <span>Plik: ${escapeHtml(currentDataset.meta.fileName || 'lokalny')}</span>
        </div>
      `;

      els.chartsContainer.appendChild(card);

      const canvas = document.getElementById(canvasId);
      MacroApp.Charts.renderLineChart(canvas, {
        indicatorName: indName,
        displayName: indName,
        unit: series.unit || '',
        labels: filteredYears,
        values,
        colorIndex: idx,
        xAxisLabel: 'Rok',
        yAxisLabel: `${indName} [${series.unit || '-'}]`,
      });
    });

    renderPreviewTable(currentDataset, filteredYears);
    els.previewCard.classList.remove('hidden');
  }

  async function handleFileSelected(file) {
    clearErrors();
    try {
      const dataset = await MacroApp.Importer.parseFile(file);
      currentDataset = dataset;

      const details = [
        `Wczytano: <strong>${escapeHtml(dataset.meta.fileName)}</strong>`,
        `format ${escapeHtml(dataset.meta.format)}`,
        dataset.meta.sheetName ? `arkusz „${escapeHtml(dataset.meta.sheetName)}”` : null,
        dataset.meta.delimiter ? `separator: ${escapeHtml(dataset.meta.delimiter)}` : null,
        `${dataset.records.length} obserwacji`,
        `wskaźniki: ${escapeHtml(dataset.indicators.join(', '))}`,
      ]
        .filter(Boolean)
        .join(' · ');

      els.fileMeta.innerHTML = details;
      els.initialHint.classList.add('hidden');
      els.filterCard.classList.remove('hidden');
      populateYearSelects(dataset.years);
      renderChartsForCurrentRange();
    } catch (err) {
      currentDataset = null;
      MacroApp.Charts.destroyAll();
      els.chartsContainer.innerHTML = '';
      els.filterCard.classList.add('hidden');
      els.previewCard.classList.add('hidden');
      els.fileMeta.textContent = `Błąd importu pliku „${file ? file.name : ''}”.`;
      showError(err && err.message ? err.message : 'Nie udało się odczytać wybranego pliku.');
    }
  }

  // Reset input value on click so re-uploading a modified file with the same name always triggers `change`
  els.fileInput.addEventListener('click', () => {
    els.fileInput.value = '';
  });

  els.fileInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) {
      handleFileSelected(file);
    }
  });

  els.yearFrom.addEventListener('change', renderChartsForCurrentRange);
  els.yearTo.addEventListener('change', renderChartsForCurrentRange);

  els.resetFilterBtn.addEventListener('click', () => {
    if (!currentDataset || !currentDataset.years.length) return;
    els.yearFrom.value = currentDataset.years[0];
    els.yearTo.value = currentDataset.years[currentDataset.years.length - 1];
    renderChartsForCurrentRange();
  });
})(window);
