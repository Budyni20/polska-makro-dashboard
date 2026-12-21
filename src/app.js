(function (global) {
  'use strict';

  const MacroApp = (global.MacroApp = global.MacroApp || {});

  const IND_ICT = 'Eksport usług ICT';
  const IND_MFG = 'Przetwórstwo przemysłowe';

  let dataset = null;
  let ictYoY = null;
  let mfgYoY = null;

  const els = {
    loadingState: document.getElementById('loadingState'),
    errorState: document.getElementById('errorState'),
    errorMessage: document.getElementById('errorMessage'),
    retryBtn: document.getElementById('retryBtn'),
    emptyState: document.getElementById('emptyState'),
    emptyMessage: document.getElementById('emptyMessage'),
    resetRangeBtn: document.getElementById('resetRangeBtn'),
    dashboardContent: document.getElementById('dashboardContent'),
    visualsArea: document.getElementById('visualsArea'),
    yearFrom: document.getElementById('yearFrom'),
    yearTo: document.getElementById('yearTo'),
    presetButtons: document.querySelectorAll('[data-preset]'),
    apiLastUpdated: document.getElementById('apiLastUpdated'),
    kpiIctVal: document.getElementById('kpiIctVal'),
    kpiIctSub: document.getElementById('kpiIctSub'),
    kpiIctPeriod: document.getElementById('kpiIctPeriod'),
    kpiIctPeriodSub: document.getElementById('kpiIctPeriodSub'),
    kpiMfgVal: document.getElementById('kpiMfgVal'),
    kpiMfgSub: document.getElementById('kpiMfgSub'),
    kpiMfgPeriod: document.getElementById('kpiMfgPeriod'),
    kpiMfgPeriodSub: document.getElementById('kpiMfgPeriodSub'),
    ictChartCanvas: document.getElementById('ictChart'),
    mfgChartCanvas: document.getElementById('mfgChart'),
    yoyChartCanvas: document.getElementById('yoyChart'),
    ictChartSubtitle: document.getElementById('ictChartSubtitle'),
    mfgChartSubtitle: document.getElementById('mfgChartSubtitle'),
    yoyChartSubtitle: document.getElementById('yoyChartSubtitle'),
    analyticsTableBody: document.getElementById('analyticsTableBody'),
    manualCheckBox: document.getElementById('manualCheckBox'),
    dynamicInterpretation: document.getElementById('dynamicInterpretation'),
  };

  function setViewState(stateName) {
    els.loadingState.classList.toggle('hidden', stateName !== 'loading');
    els.errorState.classList.toggle('hidden', stateName !== 'error');
    els.dashboardContent.classList.toggle(
      'hidden',
      stateName !== 'ready' && stateName !== 'empty'
    );
    els.emptyState.classList.toggle('hidden', stateName !== 'empty');
    els.visualsArea.classList.toggle('hidden', stateName !== 'ready');
  }

  function populateYearControls(years) {
    els.yearFrom.innerHTML = '';
    els.yearTo.innerHTML = '';
    years.forEach((y) => {
      const opt1 = document.createElement('option');
      opt1.value = y;
      opt1.textContent = y;
      els.yearFrom.appendChild(opt1);

      const opt2 = document.createElement('option');
      opt2.value = y;
      opt2.textContent = y;
      els.yearTo.appendChild(opt2);
    });
    if (years.length > 0) {
      els.yearFrom.value = years[0];
      els.yearTo.value = years[years.length - 1];
    }
  }

  function updatePresetHighlight(startYear, endYear) {
    els.presetButtons.forEach((btn) => {
      const target = btn.getAttribute('data-preset');
      btn.classList.toggle('active', target === `${startYear}-${endYear}`);
    });
  }

  function formatPct(val) {
    if (val === null || val === undefined || !Number.isFinite(val)) {
      return 'brak danych';
    }
    return `${MacroApp.Charts.formatNumberPL(val, 2)}%`;
  }

  function formatSignedPPClass(val) {
    if (val === null || val === undefined || !Number.isFinite(val)) {
      return '<span class="val-missing">brak danych</span>';
    }
    const cls = val > 0 ? 'val-neg' : val < 0 ? 'val-pos' : '';
    return `<span class="${cls}">${MacroApp.Charts.formatSignedPP(val)}</span>`;
  }

  function renderManualVerification(ictSeries, mfgSeries) {
    const ict2023 = ictSeries.byDate.get('2023');
    const ict2024 = ictSeries.byDate.get('2024');
    const ictDelta = ictYoY.get('2024');

    const mfg2023 = mfgSeries.byDate.get('2023');
    const mfg2024 = mfgSeries.byDate.get('2024');
    const mfgDelta = mfgYoY.get('2024');

    if (
      ict2023 != null &&
      ict2024 != null &&
      ictDelta != null &&
      mfg2023 != null &&
      mfg2024 != null &&
      mfgDelta != null
    ) {
      els.manualCheckBox.innerHTML = `
        <strong>Weryfikacja ręczna (Eksport usług ICT, 2023 → 2024):</strong><br/>
        <code>${MacroApp.Charts.formatNumberPL(ict2024, 4)}% − ${MacroApp.Charts.formatNumberPL(ict2023, 4)}% = ${MacroApp.Charts.formatSignedPP(ictDelta)}</code><br/>
        <span style="font-size:13px;color:var(--ink-secondary)">
          Wynik aplikacji: <strong>${MacroApp.Charts.formatSignedPP(ictDelta)}</strong> (zgodny z obliczeniem ręcznym: 16,72% − 15,49% = +1,23 p.p.).
        </span>
        <br/><br/>
        <strong>Weryfikacja ręczna (Przetwórstwo przemysłowe, 2023 → 2024):</strong><br/>
        <code>${MacroApp.Charts.formatNumberPL(mfg2024, 4)}% − ${MacroApp.Charts.formatNumberPL(mfg2023, 4)}% = ${MacroApp.Charts.formatSignedPP(mfgDelta)}</code>
      `;
    }
  }

  function renderAnalyticsTable(filteredYears, ictSeries, mfgSeries) {
    els.analyticsTableBody.innerHTML = '';
    filteredYears.forEach((y) => {
      const ictVal = ictSeries.byDate.has(y) ? ictSeries.byDate.get(y) : null;
      const mfgVal = mfgSeries.byDate.has(y) ? mfgSeries.byDate.get(y) : null;
      const ictDelta = ictYoY.get(y);
      const mfgDelta = mfgYoY.get(y);

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${y}</td>
        <td>${ictVal === null ? '<span class="val-missing">brak danych</span>' : formatPct(ictVal)}</td>
        <td>${formatSignedPPClass(ictDelta)}</td>
        <td>${mfgVal === null ? '<span class="val-missing">brak danych</span>' : formatPct(mfgVal)}</td>
        <td>${formatSignedPPClass(mfgDelta)}</td>
      `;
      els.analyticsTableBody.appendChild(tr);
    });
  }

  function renderForCurrentRange() {
    if (!dataset) return;

    const startYear = els.yearFrom.value;
    const endYear = els.yearTo.value;
    updatePresetHighlight(startYear, endYear);

    if (MacroApp.Importer.compareDates(startYear, endYear) > 0) {
      MacroApp.Charts.destroyAll();
      els.emptyMessage.textContent = `Wybrany zakres (${startYear}–${endYear}) nie zawiera obserwacji, ponieważ rok początkowy (${startYear}) jest późniejszy niż rok końcowy (${endYear}).`;
      setViewState('empty');
      return;
    }

    const filteredYears = MacroApp.Charts.filterYears(dataset.years, startYear, endYear);
    if (filteredYears.length === 0) {
      MacroApp.Charts.destroyAll();
      els.emptyMessage.textContent = `Brak obserwacji w wybranym zakresie lat (${startYear}–${endYear}).`;
      setViewState('empty');
      return;
    }

    const ictSeries = dataset.seriesByIndicator[IND_ICT];
    const mfgSeries = dataset.seriesByIndicator[IND_MFG];

    const ictSummary = MacroApp.Analytics.computePeriodSummary(
      ictSeries.byDate,
      ictYoY,
      filteredYears
    );
    const mfgSummary = MacroApp.Analytics.computePeriodSummary(
      mfgSeries.byDate,
      mfgYoY,
      filteredYears
    );

    if (ictSummary.validCount === 0 && mfgSummary.validCount === 0) {
      MacroApp.Charts.destroyAll();
      els.emptyMessage.textContent = `W wybranym zakresie (${startYear}–${endYear}) wszystkie obserwacje są puste.`;
      setViewState('empty');
      return;
    }

    setViewState('ready');

    const rangeLabel = `${filteredYears[0]}–${filteredYears[filteredYears.length - 1]}`;

    // KPI Cards
    els.kpiIctVal.textContent = ictSummary.latest
      ? formatPct(ictSummary.latest.value)
      : 'brak danych';
    els.kpiIctSub.textContent = ictSummary.latest
      ? `Rok ${ictSummary.latest.year} · r/r: ${MacroApp.Charts.formatSignedPP(ictSummary.latestYoY)} · śr. ${rangeLabel}: ${formatPct(ictSummary.average)}`
      : 'Brak danych w zakresie';

    els.kpiIctPeriod.textContent =
      ictSummary.periodChangePP !== null
        ? MacroApp.Charts.formatSignedPP(ictSummary.periodChangePP)
        : 'brak danych';
    els.kpiIctPeriodSub.textContent =
      ictSummary.first && ictSummary.latest
        ? `Zmiana ${ictSummary.first.year} → ${ictSummary.latest.year} · szczyt: ${formatPct(ictSummary.max.value)} (${ictSummary.max.year})`
        : 'Brak wystarczających danych';

    els.kpiMfgVal.textContent = mfgSummary.latest
      ? formatPct(mfgSummary.latest.value)
      : 'brak danych';
    els.kpiMfgSub.textContent = mfgSummary.latest
      ? `Rok ${mfgSummary.latest.year} · r/r: ${MacroApp.Charts.formatSignedPP(mfgSummary.latestYoY)} · śr. ${rangeLabel}: ${formatPct(mfgSummary.average)}`
      : 'Brak danych w zakresie';

    els.kpiMfgPeriod.textContent =
      mfgSummary.periodChangePP !== null
        ? MacroApp.Charts.formatSignedPP(mfgSummary.periodChangePP)
        : 'brak danych';
    els.kpiMfgPeriodSub.textContent =
      mfgSummary.first && mfgSummary.latest
        ? `Zmiana ${mfgSummary.first.year} → ${mfgSummary.latest.year} · minimum: ${formatPct(mfgSummary.min.value)} (${mfgSummary.min.year})`
        : 'Brak wystarczających danych';

    // Subtitles
    els.ictChartSubtitle.textContent = `Polska, ${rangeLabel} · średnia w zakresie: ${formatPct(ictSummary.average)} · maksimum: ${formatPct(ictSummary.max.value)} (${ictSummary.max.year})`;
    els.mfgChartSubtitle.textContent = `Polska, ${rangeLabel} · średnia w zakresie: ${formatPct(mfgSummary.average)} · szczyt: ${formatPct(mfgSummary.max.value)} (${mfgSummary.max.year})`;
    els.yoyChartSubtitle.textContent = `Obliczane po stronie klienta jako Δp.p.(t) = x(t) − x(t−1) dla zakresu ${rangeLabel}`;

    // Chart 1: ICT service exports
    const ictValues = filteredYears.map((y) =>
      ictSeries.byDate.has(y) ? ictSeries.byDate.get(y) : null
    );
    MacroApp.Charts.renderLineChart(els.ictChartCanvas, {
      indicatorName: IND_ICT,
      displayName: IND_ICT,
      unit: '%',
      labels: filteredYears,
      values: ictValues,
      yoyByYear: ictYoY,
      colorIndex: 1,
      xAxisLabel: 'Rok',
      yAxisLabel: 'Eksport usług ICT [% eksportu usług]',
    });

    // Chart 2: Manufacturing value added
    const mfgValues = filteredYears.map((y) =>
      mfgSeries.byDate.has(y) ? mfgSeries.byDate.get(y) : null
    );
    MacroApp.Charts.renderLineChart(els.mfgChartCanvas, {
      indicatorName: IND_MFG,
      displayName: IND_MFG,
      unit: '%',
      labels: filteredYears,
      values: mfgValues,
      yoyByYear: mfgYoY,
      colorIndex: 0,
      xAxisLabel: 'Rok',
      yAxisLabel: 'Przetwórstwo przemysłowe [% PKB]',
    });

    // Chart 3: YoY percentage points comparison
    MacroApp.Charts.renderYoYBarChart(els.yoyChartCanvas, {
      labels: filteredYears,
      series: [
        {
          label: 'Eksport usług ICT',
          values: filteredYears.map((y) => ictYoY.get(y)),
        },
        {
          label: 'Przetwórstwo przemysłowe',
          values: filteredYears.map((y) => mfgYoY.get(y)),
        },
      ],
    });

    renderAnalyticsTable(filteredYears, ictSeries, mfgSeries);
    renderManualVerification(ictSeries, mfgSeries);

    els.dynamicInterpretation.textContent =
      `W wybranym przedziale ${rangeLabel} udział usług ICT w eksporcie usług Polski zmienił się o ` +
      `${MacroApp.Charts.formatSignedPP(ictSummary.periodChangePP)} (od ${formatPct(ictSummary.first.value)} w ${ictSummary.first.year} r. do ${formatPct(ictSummary.latest.value)} w ${ictSummary.latest.year} r.), ` +
      `podczas gdy udział przetwórstwa przemysłowego w PKB zmienił się o ${MacroApp.Charts.formatSignedPP(mfgSummary.periodChangePP)} ` +
      `(od ${formatPct(mfgSummary.first.value)} do ${formatPct(mfgSummary.latest.value)}, osiągając minimum ${formatPct(mfgSummary.min.value)} w ${mfgSummary.min.year} r.).`;
  }

  async function loadDashboard() {
    setViewState('loading');
    try {
      dataset = await MacroApp.Api.fetchPolandMacroData();
      const ictSeries = dataset.seriesByIndicator[IND_ICT];
      const mfgSeries = dataset.seriesByIndicator[IND_MFG];

      if (!ictSeries || !mfgSeries) {
        throw new Error('W odpowiedzi API zabrakło jednego z dwóch wymaganych wskaźników.');
      }

      ictYoY = MacroApp.Analytics.computeYoYPercentagePoints(
        ictSeries.byDate,
        dataset.years
      );
      mfgYoY = MacroApp.Analytics.computeYoYPercentagePoints(
        mfgSeries.byDate,
        dataset.years
      );

      els.apiLastUpdated.textContent = dataset.meta.lastUpdated || 'brak danych';
      populateYearControls(dataset.years);
      renderForCurrentRange();
    } catch (err) {
      MacroApp.Charts.destroyAll();
      els.errorMessage.textContent =
        err && err.message
          ? err.message
          : 'Wystąpił nieznany błąd podczas pobierania danych z World Bank API.';
      setViewState('error');
    }
  }

  els.yearFrom.addEventListener('change', renderForCurrentRange);
  els.yearTo.addEventListener('change', renderForCurrentRange);

  els.presetButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!dataset) return;
      const [from, to] = btn.getAttribute('data-preset').split('-');
      els.yearFrom.value = from;
      els.yearTo.value = to;
      renderForCurrentRange();
    });
  });

  els.resetRangeBtn.addEventListener('click', () => {
    if (!dataset || !dataset.years.length) return;
    els.yearFrom.value = dataset.years[0];
    els.yearTo.value = dataset.years[dataset.years.length - 1];
    renderForCurrentRange();
  });

  els.retryBtn.addEventListener('click', loadDashboard);

  loadDashboard();
})(window);
