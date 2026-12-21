(function (global) {
  'use strict';

  const MacroApp = (global.MacroApp = global.MacroApp || {});

  const PALETTE = [
    {
      line: '#C2410C',
      fill: 'rgba(194, 65, 12, 0.10)',
      point: '#C2410C',
      barPositive: 'rgba(194, 65, 12, 0.82)',
      barNegative: 'rgba(234, 88, 12, 0.42)',
    },
    {
      line: '#0F766E',
      fill: 'rgba(15, 118, 110, 0.10)',
      point: '#0F766E',
      barPositive: 'rgba(15, 118, 110, 0.82)',
      barNegative: 'rgba(20, 184, 166, 0.42)',
    },
    {
      line: '#1D4ED8',
      fill: 'rgba(29, 78, 216, 0.10)',
      point: '#1D4ED8',
      barPositive: 'rgba(29, 78, 216, 0.80)',
      barNegative: 'rgba(59, 130, 246, 0.40)',
    },
  ];

  const activeInstances = new Map();

  function formatNumberPL(val, maxFrac) {
    if (val === null || val === undefined || !Number.isFinite(val)) {
      return 'brak danych';
    }
    return val.toLocaleString('pl-PL', {
      minimumFractionDigits: 0,
      maximumFractionDigits: maxFrac !== undefined ? maxFrac : 2,
    });
  }

  function formatSignedPP(val) {
    if (val === null || val === undefined || !Number.isFinite(val)) {
      return 'brak danych';
    }
    const sign = val > 0 ? '+' : '';
    return `${sign}${val.toLocaleString('pl-PL', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} p.p.`;
  }

  function destroyChart(canvasId) {
    const existing = activeInstances.get(canvasId);
    if (existing) {
      existing.destroy();
      activeInstances.delete(canvasId);
    }
  }

  function destroyAll() {
    activeInstances.forEach((chart) => chart.destroy());
    activeInstances.clear();
  }

  /**
   * Filters years between startYear and endYear (inclusive).
   */
  function filterYears(years, startYear, endYear) {
    const cmp = MacroApp.Importer
      ? MacroApp.Importer.compareDates
      : (a, b) => Number(a) - Number(b);
    return years.filter((y) => {
      const afterStart = !startYear || cmp(y, startYear) >= 0;
      const beforeEnd = !endYear || cmp(y, endYear) <= 0;
      return afterStart && beforeEnd;
    });
  }

  /**
   * Renders a single line chart for one indicator.
   * Preserves null values as visual gaps (spanGaps: false).
   */
  function renderLineChart(canvas, options) {
    if (!canvas || typeof global.Chart === 'undefined') {
      return null;
    }
    const canvasId = canvas.id || options.indicatorName;
    destroyChart(canvasId);

    const color = PALETTE[(options.colorIndex || 0) % PALETTE.length];
    const unit = options.unit || '%';
    const labels = options.labels || [];
    const values = options.values || [];
    const yoyByYear = options.yoyByYear || null;

    const chart = new global.Chart(canvas.getContext('2d'), {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            label: `${options.displayName || options.indicatorName} (${unit})`,
            data: values,
            borderColor: color.line,
            backgroundColor: color.fill,
            borderWidth: 2.75,
            pointRadius: 5,
            pointHoverRadius: 7.5,
            pointBackgroundColor: '#FFFFFF',
            pointBorderColor: color.point,
            pointBorderWidth: 2.5,
            tension: 0.22,
            fill: true,
            spanGaps: false, // Missing values MUST stay empty gaps, never interpolated or zeroed
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            display: false,
          },
          tooltip: {
            backgroundColor: '#111827',
            titleColor: '#F9FAFB',
            bodyColor: '#F3F4F6',
            padding: 12,
            cornerRadius: 8,
            displayColors: false,
            callbacks: {
              title: (items) => (items.length ? `Rok ${items[0].label}` : ''),
              label: (ctx) => {
                const raw = ctx.parsed.y;
                if (raw === null || raw === undefined || Number.isNaN(raw)) {
                  return `${options.displayName || options.indicatorName}: brak danych`;
                }
                const lines = [
                  `Wartość: ${formatNumberPL(raw, 2)} ${unit}`,
                ];
                if (yoyByYear) {
                  const yearKey = String(ctx.label);
                  const yoy = yoyByYear.get(yearKey);
                  if (yoy !== null && yoy !== undefined && Number.isFinite(yoy)) {
                    lines.push(`Zmiana r/r: ${formatSignedPP(yoy)}`);
                  } else {
                    lines.push('Zmiana r/r: brak danych (brak roku t-1)');
                  }
                }
                return lines;
              },
            },
          },
        },
        scales: {
          x: {
            title: {
              display: true,
              text: options.xAxisLabel || 'Rok',
              color: '#4B5563',
              font: { size: 12, weight: '600' },
              padding: { top: 8 },
            },
            grid: {
              display: false,
            },
            ticks: {
              color: '#374151',
              font: { size: 12 },
            },
          },
          y: {
            title: {
              display: true,
              text: options.yAxisLabel || `${options.displayName || options.indicatorName} [${unit}]`,
              color: '#4B5563',
              font: { size: 12, weight: '600' },
              padding: { bottom: 8 },
            },
            grid: {
              color: 'rgba(17, 24, 39, 0.08)',
              drawBorder: false,
            },
            ticks: {
              color: '#374151',
              font: { size: 12 },
              callback: (value) => `${formatNumberPL(Number(value), 1)} ${unit}`,
            },
          },
        },
      },
    });

    activeInstances.set(canvasId, chart);
    return chart;
  }

  /**
   * Renders a grouped bar chart for Year-over-Year changes in percentage points (p.p.).
   */
  function renderYoYBarChart(canvas, options) {
    if (!canvas || typeof global.Chart === 'undefined') {
      return null;
    }
    const canvasId = canvas.id || 'yoy-chart';
    destroyChart(canvasId);

    const datasets = (options.series || []).map((s, idx) => {
      const color = PALETTE[idx % PALETTE.length];
      return {
        label: `${s.label} (zmiana r/r w p.p.)`,
        data: s.values,
        backgroundColor: color.barPositive,
        borderColor: color.line,
        borderWidth: 1.5,
        borderRadius: 4,
      };
    });

    const chart = new global.Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: options.labels || [],
        datasets,
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: 'index',
          intersect: false,
        },
        plugins: {
          legend: {
            position: 'top',
            align: 'end',
            labels: {
              color: '#1F2937',
              usePointStyle: true,
              boxWidth: 10,
              font: { size: 12, weight: '600' },
            },
          },
          tooltip: {
            backgroundColor: '#111827',
            padding: 12,
            cornerRadius: 8,
            callbacks: {
              title: (items) => (items.length ? `Zmiana r/r w roku ${items[0].label}` : ''),
              label: (ctx) => {
                const raw = ctx.parsed.y;
                if (raw === null || raw === undefined || Number.isNaN(raw)) {
                  return `${ctx.dataset.label}: brak danych (brak roku t-1)`;
                }
                return `${ctx.dataset.label}: ${formatSignedPP(raw)}`;
              },
            },
          },
        },
        scales: {
          x: {
            title: {
              display: true,
              text: 'Rok (porównanie t względem t-1)',
              color: '#4B5563',
              font: { size: 12, weight: '600' },
              padding: { top: 8 },
            },
            grid: { display: false },
            ticks: { color: '#374151', font: { size: 12 } },
          },
          y: {
            title: {
              display: true,
              text: 'Zmiana rok do roku [p.p.]',
              color: '#4B5563',
              font: { size: 12, weight: '600' },
              padding: { bottom: 8 },
            },
            grid: {
              color: (ctx) =>
                ctx.tick && ctx.tick.value === 0
                  ? 'rgba(17, 24, 39, 0.35)'
                  : 'rgba(17, 24, 39, 0.08)',
            },
            ticks: {
              color: '#374151',
              font: { size: 12 },
              callback: (value) => `${formatNumberPL(Number(value), 1)} p.p.`,
            },
          },
        },
      },
    });

    activeInstances.set(canvasId, chart);
    return chart;
  }

  MacroApp.Charts = {
    PALETTE,
    formatNumberPL,
    formatSignedPP,
    filterYears,
    renderLineChart,
    renderYoYBarChart,
    destroyChart,
    destroyAll,
  };
})(window);
