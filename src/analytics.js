(function (global) {
  'use strict';

  const MacroApp = (global.MacroApp = global.MacroApp || {});

  /**
   * Computes Year-over-Year change in percentage points (p.p.):
   *   delta_pp(t) = x(t) - x(t - 1)
   * Strictly matches the observation from the exact previous year (t - 1).
   * If either x(t) or x(t - 1) is missing/null, the YoY value is null.
   */
  function computeYoYPercentagePoints(byDateMap, years) {
    const yoyMap = new Map();
    years.forEach((yearStr) => {
      const yearNum = Number(yearStr);
      if (!Number.isInteger(yearNum)) {
        yoyMap.set(String(yearStr), null);
        return;
      }
      const curr = byDateMap.get(String(yearNum));
      const prev = byDateMap.get(String(yearNum - 1));
      if (
        curr !== null &&
        curr !== undefined &&
        prev !== null &&
        prev !== undefined &&
        Number.isFinite(curr) &&
        Number.isFinite(prev)
      ) {
        yoyMap.set(String(yearNum), curr - prev);
      } else {
        yoyMap.set(String(yearNum), null);
      }
    });
    return yoyMap;
  }

  /**
   * Computes period-level summary metrics dynamically for the selected year range.
   */
  function computePeriodSummary(byDateMap, fullYoYMap, filteredYears) {
    const points = filteredYears
      .map((y) => ({ year: String(y), value: byDateMap.has(String(y)) ? byDateMap.get(String(y)) : null }))
      .filter((p) => p.value !== null && p.value !== undefined && Number.isFinite(p.value));

    const validCount = points.length;
    const missingCount = filteredYears.length - validCount;

    if (validCount === 0) {
      return {
        validCount: 0,
        missingCount,
        first: null,
        latest: null,
        latestYoY: null,
        periodChangePP: null,
        average: null,
        min: null,
        max: null,
      };
    }

    const first = points[0];
    const latest = points[points.length - 1];
    const latestYoY = fullYoYMap ? fullYoYMap.get(latest.year) : null;
    const periodChangePP = validCount >= 2 ? latest.value - first.value : 0;

    let sum = 0;
    let min = points[0];
    let max = points[0];
    points.forEach((p) => {
      sum += p.value;
      if (p.value < min.value) min = p;
      if (p.value > max.value) max = p;
    });

    return {
      validCount,
      missingCount,
      first,
      latest,
      latestYoY: latestYoY === undefined ? null : latestYoY,
      periodChangePP,
      average: sum / validCount,
      min,
      max,
    };
  }

  MacroApp.Analytics = {
    computeYoYPercentagePoints,
    computePeriodSummary,
  };
})(window);
