import crypto from 'node:crypto';
import * as XLSX from 'xlsx';
import type {
  ColumnSummary,
  CorrelationPair,
  HypothesisTestResult,
  PreprocessingSuggestion,
  RegressionCoefficient,
  RegressionResult,
  StatsAnalysisResult,
} from '../src/types.ts';

export function computeRowsChecksum(rows: DataRow[]): string {
  return crypto.createHash('sha256').update(JSON.stringify(rows)).digest('hex').slice(0, 16);
}

export type DataRow = Record<string, string | number | null>;

// --- Mathematical Special Functions for Exact p-values ---

function logGamma(z: number): number {
  const g = 7;
  const c = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ];
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  let x = c[0];
  const t = z - 1;
  for (let i = 1; i < g + 2; i++) {
    x += c[i] / (t + i);
  }
  const w = t + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (t + 0.5) * Math.log(w) - w + Math.log(x);
}

function betacf(a: number, b: number, x: number): number {
  const maxIter = 200;
  const eps = 3.0e-7;
  const fpmin = 1.0e-30;
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < fpmin) d = fpmin;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= maxIter; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpmin) d = fpmin;
    c = 1 + aa / c;
    if (Math.abs(c) < fpmin) c = fpmin;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < fpmin) d = fpmin;
    c = 1 + aa / c;
    if (Math.abs(c) < fpmin) c = fpmin;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < eps) break;
  }
  return h;
}

function regularizedIncompleteBeta(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x)
  );
  if (x < (a + 1) / (a + b + 2)) {
    return (bt * betacf(a, b, x)) / a;
  }
  return 1 - (bt * betacf(b, a, 1 - x)) / b;
}

export function studentTTwoTailedPValue(t: number, df: number): number {
  if (!Number.isFinite(t) || df <= 0) return 1;
  if (t === 0) return 1;
  const x = df / (df + t * t);
  const p = regularizedIncompleteBeta(x, df / 2, 0.5);
  return Math.max(0, Math.min(1, p));
}

export function fDistPValue(f: number, df1: number, df2: number): number {
  if (!Number.isFinite(f) || f <= 0 || df1 <= 0 || df2 <= 0) return 1;
  const x = (df1 * f) / (df1 * f + df2);
  const p = 1 - regularizedIncompleteBeta(x, df1 / 2, df2 / 2);
  return Math.max(0, Math.min(1, p));
}

// Inverse Student's t critical value for 95% two-tailed CI via bisection
export function tCritical95(df: number): number {
  if (df <= 0) return 1.96;
  let lo = 0;
  let hi = 20;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    const p = studentTTwoTailedPValue(mid, df);
    if (p > 0.05) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function invertMatrix(matrix: number[][]): number[][] | null {
  const n = matrix.length;
  const aug: number[][] = matrix.map((row, i) => [
    ...row,
    ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)),
  ]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(aug[r][col]) > Math.abs(aug[pivotRow][col])) pivotRow = r;
    }
    if (Math.abs(aug[pivotRow][col]) < 1e-12) return null;
    if (pivotRow !== col) {
      [aug[col], aug[pivotRow]] = [aug[pivotRow], aug[col]];
    }
    const pivot = aug[col][col];
    for (let j = 0; j < 2 * n; j++) aug[col][j] /= pivot;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = aug[r][col];
      for (let j = 0; j < 2 * n; j++) {
        aug[r][j] -= factor * aug[col][j];
      }
    }
  }
  return aug.map((row) => row.slice(n));
}

function round(val: number, digits = 4): number {
  if (!Number.isFinite(val)) return 0;
  const m = 10 ** digits;
  return Math.round(val * m) / m;
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

function toNumeric(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const cleaned = String(v).trim().replace(/,/g, '');
  if (cleaned === '' || cleaned.toLowerCase() === 'na' || cleaned.toLowerCase() === 'null' || cleaned.toLowerCase() === 'nan') {
    return null;
  }
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

// --- Parse CSV / Excel Buffers ---

export function parseSpreadsheetBuffer(buffer: Buffer, originalName: string): { rows: DataRow[]; headers: string[] } {
  const wb = XLSX.read(buffer, { type: 'buffer', cellDates: true });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) {
    throw new Error('The uploaded file does not contain any readable sheets.');
  }
  const sheet = wb.Sheets[sheetName];
  const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
    defval: null,
    raw: true,
  });
  if (!json || json.length === 0) {
    throw new Error(`No data rows were found in "${originalName}". Make sure the first row has column headers.`);
  }
  const headers = Array.from(
    new Set(json.flatMap((row) => Object.keys(row).map((k) => k.trim())).filter(Boolean))
  );
  if (headers.length === 0) {
    throw new Error('No column headers were detected in the uploaded file.');
  }
  const rows: DataRow[] = json.map((rawRow) => {
    const out: DataRow = {};
    for (const h of headers) {
      const val = rawRow[h];
      if (val === undefined || val === null || String(val).trim() === '') {
        out[h] = null;
      } else if (typeof val === 'number') {
        out[h] = Number.isFinite(val) ? val : null;
      } else if (val instanceof Date) {
        out[h] = val.toISOString().split('T')[0];
      } else {
        const num = toNumeric(val);
        out[h] = num !== null && /^-?\d[\d,]*(\.\d+)?$/.test(String(val).trim()) ? num : String(val).trim();
      }
    }
    return out;
  });
  return { rows, headers };
}

export function summarizeColumns(rows: DataRow[], headers?: string[]): { columns: ColumnSummary[]; missingTotal: number } {
  const cols = headers ?? (rows[0] ? Object.keys(rows[0]) : []);
  let missingTotal = 0;

  const columns: ColumnSummary[] = cols.map((name) => {
    const rawValues = rows.map((r) => r[name]);
    const nonNull = rawValues.filter((v) => v !== null && v !== undefined && String(v).trim() !== '');
    const missingCount = rows.length - nonNull.length;
    missingTotal += missingCount;

    if (nonNull.length === 0) {
      return {
        name,
        type: 'empty',
        nonNullCount: 0,
        missingCount,
        uniqueCount: 0,
      };
    }

    const nums = nonNull.map(toNumeric).filter((n): n is number => n !== null);
    const uniqueCount = new Set(nonNull.map((v) => String(v))).size;
    const isNumeric = nums.length >= Math.max(1, Math.floor(nonNull.length * 0.8));

    if (isNumeric) {
      const sorted = [...nums].sort((a, b) => a - b);
      const n = nums.length;
      const mean = nums.reduce((acc, v) => acc + v, 0) / n;
      const variance = n > 1 ? nums.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (n - 1) : 0;
      const stdDev = Math.sqrt(variance);
      const q1 = quantile(sorted, 0.25);
      const q3 = quantile(sorted, 0.75);
      const iqr = q3 - q1;
      const lowerFence = q1 - 1.5 * iqr;
      const upperFence = q3 + 1.5 * iqr;
      const outlierCount = iqr > 0 ? nums.filter((v) => v < lowerFence || v > upperFence).length : 0;
      const skewness =
        n > 2 && stdDev > 0
          ? nums.reduce((acc, v) => acc + ((v - mean) / stdDev) ** 3, 0) * (n / ((n - 1) * (n - 2)))
          : 0;
      return {
        name,
        type: 'numeric',
        nonNullCount: nonNull.length,
        missingCount,
        uniqueCount,
        outlierCount,
        mean: round(mean, 4),
        median: round(quantile(sorted, 0.5), 4),
        stdDev: round(stdDev, 4),
        min: round(sorted[0], 4),
        max: round(sorted[sorted.length - 1], 4),
        q1: round(q1, 4),
        q3: round(q3, 4),
        skewness: round(skewness, 3),
      };
    }

    return {
      name,
      type: 'categorical',
      nonNullCount: nonNull.length,
      missingCount,
      uniqueCount,
    };
  });

  return { columns, missingTotal };
}

function pearson(xs: number[], ys: number[]): { r: number; pValue: number; n: number } {
  const n = xs.length;
  if (n < 3) return { r: 0, pValue: 1, n };
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    const a = xs[i] - mx;
    const b = ys[i] - my;
    num += a * b;
    dx += a * a;
    dy += b * b;
  }
  const denom = Math.sqrt(dx * dy);
  if (denom === 0) return { r: 0, pValue: 1, n };
  const r = Math.max(-1, Math.min(1, num / denom));
  if (Math.abs(r) >= 0.999999) return { r: round(r, 4), pValue: 0, n };
  const t = r * Math.sqrt((n - 2) / (1 - r * r));
  const p = studentTTwoTailedPValue(t, n - 2);
  return { r: round(r, 4), pValue: Number(p.toExponential(3)), n };
}

function corrStrength(r: number): CorrelationPair['strength'] {
  const abs = Math.abs(r);
  if (abs >= 0.7) return 'Strong';
  if (abs >= 0.4) return 'Moderate';
  if (abs >= 0.2) return 'Weak';
  return 'Negligible';
}

export function runOlsRegression(
  rows: DataRow[],
  target: string,
  predictors: string[]
): RegressionResult | null {
  if (!target || predictors.length === 0) return null;
  const validPredictors = predictors.filter((p) => p !== target);
  if (validPredictors.length === 0) return null;

  const cleanRows: { y: number; xs: number[] }[] = [];
  for (const row of rows) {
    const y = toNumeric(row[target]);
    if (y === null) continue;
    const xs: number[] = [];
    let ok = true;
    for (const p of validPredictors) {
      const v = toNumeric(row[p]);
      if (v === null) {
        ok = false;
        break;
      }
      xs.push(v);
    }
    if (ok) cleanRows.push({ y, xs });
  }

  const n = cleanRows.length;
  const k = validPredictors.length;
  if (n <= k + 2) return null;

  // Build X (with intercept column) and y
  const pCols = k + 1;
  const X = cleanRows.map((r) => [1, ...r.xs]);
  const y = cleanRows.map((r) => r.y);

  // X'X
  const XtX: number[][] = Array.from({ length: pCols }, () => Array(pCols).fill(0));
  const Xty: number[] = Array(pCols).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < pCols; j++) {
      Xty[j] += X[i][j] * y[i];
      for (let m = 0; m < pCols; m++) {
        XtX[j][m] += X[i][j] * X[i][m];
      }
    }
  }

  const XtXInv = invertMatrix(XtX);
  if (!XtXInv) return null;

  // Beta = (X'X)^-1 X'y
  const beta: number[] = Array.from({ length: pCols }, (_, j) =>
    XtXInv[j].reduce((sum, val, m) => sum + val * Xty[m], 0)
  );

  const yMean = y.reduce((a, b) => a + b, 0) / n;
  const predicted = X.map((xi) => xi.reduce((sum, v, j) => sum + v * beta[j], 0));
  const residuals = y.map((yi, i) => yi - predicted[i]);

  const sse = residuals.reduce((s, e) => s + e * e, 0);
  const sst = y.reduce((s, yi) => s + (yi - yMean) ** 2, 0);
  const ssr = Math.max(0, sst - sse);
  const dfModel = k;
  const dfError = n - pCols;

  const rSquared = sst > 0 ? Math.max(0, Math.min(1, 1 - sse / sst)) : 0;
  const adjRSquared = dfError > 0 ? 1 - (1 - rSquared) * ((n - 1) / dfError) : rSquared;
  const mse = dfError > 0 ? sse / dfError : 0;
  const msr = dfModel > 0 ? ssr / dfModel : 0;
  const fStat = mse > 0 ? msr / mse : 0;
  const fPValue = fDistPValue(fStat, dfModel, dfError);
  const rmse = Math.sqrt(mse);
  const tCrit = tCritical95(dfError);

  const terms = ['Intercept', ...validPredictors];
  const coefficients: RegressionCoefficient[] = terms.map((term, j) => {
    const se = Math.sqrt(Math.max(0, mse * XtXInv[j][j]));
    const tStat = se > 0 ? beta[j] / se : 0;
    const pValue = studentTTwoTailedPValue(tStat, dfError);
    return {
      term,
      estimate: round(beta[j], 4),
      stdError: round(se, 4),
      tStat: round(tStat, 4),
      pValue: Number(pValue.toExponential(3)),
      ciLower: round(beta[j] - tCrit * se, 4),
      ciUpper: round(beta[j] + tCrit * se, 4),
      significant: pValue < 0.05,
    };
  });

  // Scatter points using primary predictor (validPredictors[0])
  const scatterPoints = cleanRows.slice(0, 120).map((r, i) => ({
    x: round(r.xs[0], 4),
    y: round(r.y, 4),
    predicted: round(predicted[i], 4),
    residual: round(residuals[i], 4),
  }));

  const primarySlope = coefficients[1];
  const r2Pct = Math.round(rSquared * 1000) / 10;
  const direction = primarySlope.estimate >= 0 ? 'increases' : 'decreases';
  const plainExplanation = `This model explains about ${r2Pct}% of the variation in "${target}" using ${validPredictors.join(', ')} (n = ${n} complete rows). Holding other factors steady, a 1-unit rise in "${validPredictors[0]}" is associated with "${target}" moving by ${primarySlope.estimate} units (${direction}), with p = ${primarySlope.pValue}. Remember: statistical association does not prove direct causation.`;

  return {
    target,
    predictors: validPredictors,
    n,
    rSquared: round(rSquared, 4),
    adjRSquared: round(adjRSquared, 4),
    fStat: round(fStat, 4),
    fPValue: Number(fPValue.toExponential(3)),
    rmse: round(rmse, 4),
    intercept: round(beta[0], 4),
    coefficients,
    scatterPoints,
    xAxisLabel: validPredictors[0],
    plainExplanation,
    assumptionsNote:
      'OLS assumes a roughly linear relationship, independent observations, constant residual spread, and no extreme multicollinearity between predictors.',
  };
}

export function analyzeDataset(
  datasetId: string,
  rows: DataRow[],
  options?: { target?: string; predictors?: string[]; researchQuestion?: string }
): StatsAnalysisResult {
  const { columns, missingTotal } = summarizeColumns(rows);
  const numericColumns = columns.filter((c) => c.type === 'numeric' && c.uniqueCount > 1).map((c) => c.name);
  const categoricalColumns = columns.filter((c) => c.type === 'categorical').map((c) => c.name);

  // Pairwise Pearson correlations
  const matrixValues: number[][] = [];
  const topCorrelations: CorrelationPair[] = [];

  for (let i = 0; i < numericColumns.length; i++) {
    const rowVals: number[] = [];
    for (let j = 0; j < numericColumns.length; j++) {
      if (i === j) {
        rowVals.push(1);
        continue;
      }
      const xs: number[] = [];
      const ys: number[] = [];
      for (const r of rows) {
        const vx = toNumeric(r[numericColumns[i]]);
        const vy = toNumeric(r[numericColumns[j]]);
        if (vx !== null && vy !== null) {
          xs.push(vx);
          ys.push(vy);
        }
      }
      const res = pearson(xs, ys);
      rowVals.push(round(res.r, 3));
      if (j > i) {
        topCorrelations.push({
          x: numericColumns[i],
          y: numericColumns[j],
          r: res.r,
          pValue: res.pValue,
          n: res.n,
          strength: corrStrength(res.r),
          direction: res.r > 0.05 ? 'Positive' : res.r < -0.05 ? 'Negative' : 'None',
          significant: res.pValue < 0.05,
        });
      }
    }
    matrixValues.push(rowVals);
  }

  topCorrelations.sort((a, b) => Math.abs(b.r) - Math.abs(a.r));

  // Choose target and predictors intelligently
  let target = options?.target && numericColumns.includes(options.target) ? options.target : '';
  let predictors = (options?.predictors ?? []).filter((p) => numericColumns.includes(p) && p !== target);

  if (!target && numericColumns.length >= 2) {
    // Prefer column matching keywords from question, else last numeric column
    const q = (options?.researchQuestion ?? '').toLowerCase();
    const matched = numericColumns.find((c) => {
      const normalized = c.toLowerCase().replace(/[_-]/g, ' ');
      return normalized.split(' ').some((tok) => tok.length > 3 && q.includes(tok));
    });
    target = matched ?? numericColumns[numericColumns.length - 1];
    // Wait: if the first match is the predictor (e.g. "sunlight" in "Does sunlight affect plant growth?"), prefer the strongest correlated other column
    if (matched && topCorrelations.length > 0 && /affect|impact|effect|drive|predict|cause|influence/.test(q)) {
      const afterVerb = q.split(/affect|impact|effect on|drive|predict|cause|influence/)[1] ?? '';
      const outcomeMatch = numericColumns.find((c) =>
        c.toLowerCase().replace(/[_-]/g, ' ').split(' ').some((tok) => tok.length > 3 && afterVerb.includes(tok))
      );
      if (outcomeMatch) target = outcomeMatch;
    }
  }
  if (target && predictors.length === 0) {
    // Use up to 2 strongest correlated predictors
    const related = topCorrelations
      .filter((c) => c.x === target || c.y === target)
      .map((c) => (c.x === target ? c.y : c.x));
    predictors = related.length > 0 ? related.slice(0, 2) : numericColumns.filter((c) => c !== target).slice(0, 2);
  }

  const regression = target && predictors.length > 0 ? runOlsRegression(rows, target, predictors) : null;

  // Build histograms for up to 4 numeric columns
  const distributions = numericColumns.slice(0, 4).map((col) => {
    const vals = rows.map((r) => toNumeric(r[col])).filter((n): n is number => n !== null);
    if (vals.length === 0) return { column: col, bins: [] };
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const binCount = Math.min(8, Math.max(4, Math.ceil(Math.sqrt(vals.length))));
    const span = max - min || 1;
    const width = span / binCount;
    const counts = Array(binCount).fill(0);
    for (const v of vals) {
      const idx = Math.min(binCount - 1, Math.floor((v - min) / width));
      counts[idx]++;
    }
    return {
      column: col,
      bins: counts.map((count, idx) => ({
        label: `${round(min + idx * width, 1)}–${round(min + (idx + 1) * width, 1)}`,
        count,
      })),
    };
  });

  const completeRows = rows.filter((r) => numericColumns.every((c) => toNumeric(r[c]) !== null)).length;

  // Duplicate row detection
  const seen = new Set<string>();
  let duplicateCount = 0;
  for (const r of rows) {
    const key = JSON.stringify(r);
    if (seen.has(key)) duplicateCount++;
    else seen.add(key);
  }

  // Outlier total & preprocessing suggestions
  let outlierTotal = 0;
  const preprocessingSuggestions: PreprocessingSuggestion[] = [];
  if (duplicateCount > 0) {
    preprocessingSuggestions.push({
      severity: 'action',
      column: 'All rows',
      issue: `${duplicateCount} duplicate row${duplicateCount === 1 ? '' : 's'} detected.`,
      recommendation: 'Review duplicate observations before running regression so standard errors are not artificially narrowed.',
    });
  }
  for (const col of columns) {
    if (col.type === 'empty') {
      preprocessingSuggestions.push({
        severity: 'action',
        column: col.name,
        issue: 'Column contains no valid values.',
        recommendation: 'Drop this empty column before statistical modeling.',
      });
      continue;
    }
    if (col.missingCount > 0) {
      const pct = Math.round((col.missingCount / Math.max(1, rows.length)) * 100);
      preprocessingSuggestions.push({
        severity: pct >= 15 ? 'action' : 'warning',
        column: col.name,
        issue: `${col.missingCount} missing value${col.missingCount === 1 ? '' : 's'} (${pct}%).`,
        recommendation:
          col.type === 'numeric'
            ? pct >= 15
              ? 'Check whether missingness is systematic before imputing or dropping rows.'
              : 'Consider median imputation or listwise deletion for regression.'
            : 'Label missing categories explicitly as "Unknown" or exclude incomplete rows.',
      });
    }
    if (col.type === 'numeric') {
      const oc = col.outlierCount ?? 0;
      outlierTotal += oc;
      if (oc > 0) {
        preprocessingSuggestions.push({
          severity: 'warning',
          column: col.name,
          issue: `${oc} potential outlier${oc === 1 ? '' : 's'} outside the 1.5× IQR fence.`,
          recommendation: 'Inspect these observations for measurement errors and consider sensitivity checks with and without them.',
        });
      }
      if (Math.abs(col.skewness ?? 0) > 1.2) {
        preprocessingSuggestions.push({
          severity: 'info',
          column: col.name,
          issue: `Skewed distribution (skewness = ${col.skewness}).`,
          recommendation: 'Consider log/sqrt transformation or non-parametric checks when interpreting means.',
        });
      }
      if (col.uniqueCount <= 1) {
        preprocessingSuggestions.push({
          severity: 'info',
          column: col.name,
          issue: 'Constant numeric column (no variation).',
          recommendation: 'Exclude from correlation and regression models because it adds no explanatory information.',
        });
      }
    }
  }
  if (preprocessingSuggestions.length === 0) {
    preprocessingSuggestions.push({
      severity: 'info',
      column: 'Dataset',
      issue: 'No missing values, duplicates, or extreme IQR outliers detected.',
      recommendation: 'Dataset is ready for correlation, hypothesis testing, and OLS regression.',
    });
  }

  // Automatic plain-English trend detection
  const autoTrends: string[] = [];
  const strongest = topCorrelations[0];
  if (strongest) {
    autoTrends.push(
      `Strongest relationship: "${strongest.x}" and "${strongest.y}" show a ${strongest.strength.toLowerCase()} ${strongest.direction.toLowerCase()} correlation (r = ${strongest.r}, p = ${strongest.pValue}, n = ${strongest.n}).`
    );
  }
  const sigCount = topCorrelations.filter((c) => c.significant).length;
  if (topCorrelations.length > 0) {
    autoTrends.push(`${sigCount} of ${topCorrelations.length} variable pairs reached statistical significance (p < 0.05).`);
  }
  if (regression) {
    autoTrends.push(
      `OLS model predicting "${regression.target}" from ${regression.predictors.join(', ')} explains ${Math.round(regression.rSquared * 1000) / 10}% of observed variance (R² = ${regression.rSquared}, p = ${regression.fPValue}).`
    );
  }
  if (rows.length < 30) {
    autoTrends.push(
      `Sample size note: n = ${rows.length} rows. Interpret p-values and confidence intervals cautiously and consider collecting more observations.`
    );
  }

  return {
    datasetId,
    rowCount: rows.length,
    columnCount: columns.length,
    missingTotal,
    duplicateCount,
    outlierTotal,
    cleanedRows: completeRows,
    numericColumns,
    categoricalColumns,
    descriptives: columns,
    correlationMatrix: { labels: numericColumns, values: matrixValues },
    topCorrelations: topCorrelations.slice(0, 12),
    regression,
    distributions,
    preprocessingSuggestions,
    autoTrends,
    computedAt: new Date().toISOString(),
  };
}

export function runHypothesisTest(
  rows: DataRow[],
  params: {
    testType: 'welch_t' | 'one_sample_t' | 'correlation_t';
    variable: string;
    secondVariable?: string;
    groupColumn?: string;
    hypothesizedMean?: number;
    alpha?: number;
  }
): HypothesisTestResult {
  const alpha = params.alpha && params.alpha > 0 && params.alpha < 0.5 ? params.alpha : 0.05;

  if (params.testType === 'correlation_t') {
    const varB = params.secondVariable;
    if (!varB) throw new Error('Choose a second numeric variable for a correlation test.');
    const xs: number[] = [];
    const ys: number[] = [];
    for (const r of rows) {
      const vx = toNumeric(r[params.variable]);
      const vy = toNumeric(r[varB]);
      if (vx !== null && vy !== null) {
        xs.push(vx);
        ys.push(vy);
      }
    }
    const n = xs.length;
    if (n < 4) throw new Error('Need at least 4 paired observations for a correlation test.');
    const res = pearson(xs, ys);
    const df = n - 2;
    const tStat = Math.abs(res.r) >= 0.999999 ? 999 : res.r * Math.sqrt(df / (1 - res.r * res.r));
    // Fisher z CI for Pearson r
    const z = 0.5 * Math.log((1 + Math.min(0.9999, Math.max(-0.9999, res.r))) / (1 - Math.min(0.9999, Math.max(-0.9999, res.r))));
    const seZ = 1 / Math.sqrt(n - 3);
    const lo = Math.tanh(z - 1.96 * seZ);
    const hi = Math.tanh(z + 1.96 * seZ);
    const sig = res.pValue < alpha;
    return {
      testType: 'correlation_t',
      title: `Pearson Correlation Test: ${params.variable} vs ${varB}`,
      variable: `${params.variable} & ${varB}`,
      statistic: round(tStat, 4),
      df,
      pValue: res.pValue,
      ciLower: round(lo, 4),
      ciUpper: round(hi, 4),
      alpha,
      significant: sig,
      plainConclusion: sig
        ? `At α = ${alpha}, there is statistically significant linear association between "${params.variable}" and "${varB}" (r = ${res.r}, p = ${res.pValue}, n = ${n}). This supports rejecting the zero-correlation null hypothesis, though it does not prove causation.`
        : `At α = ${alpha}, there is not enough evidence to reject zero linear correlation between "${params.variable}" and "${varB}" (r = ${res.r}, p = ${res.pValue}, n = ${n}).`,
    };
  }

  if (params.testType === 'one_sample_t') {
    const mu0 = Number(params.hypothesizedMean ?? 0);
    const vals = rows.map((r) => toNumeric(r[params.variable])).filter((v): v is number => v !== null);
    const n = vals.length;
    if (n < 3) throw new Error('Need at least 3 numeric observations for a one-sample t-test.');
    const mean = vals.reduce((a, b) => a + b, 0) / n;
    const s2 = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1);
    const se = Math.sqrt(s2 / n);
    const df = n - 1;
    const tStat = se > 0 ? (mean - mu0) / se : 0;
    const pValue = Number(studentTTwoTailedPValue(tStat, df).toExponential(3));
    const tCrit = tCritical95(df);
    const sig = pValue < alpha;
    return {
      testType: 'one_sample_t',
      title: `One-Sample t-Test: ${params.variable} vs μ₀ = ${mu0}`,
      variable: params.variable,
      groupA: { label: params.variable, n, mean: round(mean, 4), stdDev: round(Math.sqrt(s2), 4) },
      statistic: round(tStat, 4),
      df,
      pValue,
      ciLower: round(mean - tCrit * se, 4),
      ciUpper: round(mean + tCrit * se, 4),
      alpha,
      significant: sig,
      plainConclusion: sig
        ? `The sample mean (${round(mean, 3)}) differs significantly from ${mu0} (t = ${round(tStat, 3)}, df = ${df}, p = ${pValue}).`
        : `The sample mean (${round(mean, 3)}) does not differ significantly from ${mu0} at α = ${alpha} (p = ${pValue}).`,
    };
  }

  // Welch two-sample t-test (using categorical group column or median split of numeric column)
  const gCol = params.groupColumn;
  let labelA = 'Lower Group';
  let labelB = 'Upper Group';
  const groupAVals: number[] = [];
  const groupBVals: number[] = [];

  if (gCol && gCol !== '__median_split__') {
    const groups = new Map<string, number[]>();
    for (const r of rows) {
      const y = toNumeric(r[params.variable]);
      const g = r[gCol];
      if (y === null || g === null || g === undefined || String(g).trim() === '') continue;
      const gk = String(g).trim();
      const arr = groups.get(gk) ?? [];
      arr.push(y);
      groups.set(gk, arr);
    }
    const keys = Array.from(groups.keys());
    if (keys.length < 2) {
      throw new Error(`Column "${gCol}" needs at least 2 distinct groups to compare.`);
    }
    // Check if numeric group column -> median split; else top 2 largest groups
    const sortedKeys = [...keys].sort((a, b) => (groups.get(b)?.length ?? 0) - (groups.get(a)?.length ?? 0));
    labelA = sortedKeys[0];
    labelB = sortedKeys[1];
    groupAVals.push(...(groups.get(labelA) ?? []));
    groupBVals.push(...(groups.get(labelB) ?? []));
  } else {
    const pairs = rows
      .map((r) => toNumeric(r[params.variable]))
      .filter((v): v is number => v !== null)
      .sort((a, b) => a - b);
    if (pairs.length < 6) throw new Error('Need at least 6 numeric rows to compare two groups.');
    const med = quantile(pairs, 0.5);
    labelA = `≤ ${round(med, 2)}`;
    labelB = `> ${round(med, 2)}`;
    for (const v of pairs) {
      if (v <= med) groupAVals.push(v);
      else groupBVals.push(v);
    }
  }

  if (groupAVals.length < 2 || groupBVals.length < 2) {
    throw new Error('Each group needs at least 2 observations for a Welch t-test.');
  }

  const n1 = groupAVals.length;
  const n2 = groupBVals.length;
  const m1 = groupAVals.reduce((a, b) => a + b, 0) / n1;
  const m2 = groupBVals.reduce((a, b) => a + b, 0) / n2;
  const v1 = groupAVals.reduce((a, b) => a + (b - m1) ** 2, 0) / (n1 - 1);
  const v2 = groupBVals.reduce((a, b) => a + (b - m2) ** 2, 0) / (n2 - 1);
  const se2 = v1 / n1 + v2 / n2;
  const se = Math.sqrt(se2);
  const diff = m1 - m2;
  const tStat = se > 0 ? diff / se : 0;
  const dfDenom = (v1 / n1) ** 2 / (n1 - 1) + (v2 / n2) ** 2 / (n2 - 1);
  const df = dfDenom > 0 ? se2 ** 2 / dfDenom : n1 + n2 - 2;
  const pValue = Number(studentTTwoTailedPValue(tStat, df).toExponential(3));
  const tCrit = tCritical95(df);
  const sig = pValue < alpha;

  return {
    testType: 'welch_t',
    title: `Welch Two-Sample t-Test: ${params.variable} (${labelA} vs ${labelB})`,
    variable: params.variable,
    groupColumn: gCol,
    groupA: { label: labelA, n: n1, mean: round(m1, 4), stdDev: round(Math.sqrt(v1), 4) },
    groupB: { label: labelB, n: n2, mean: round(m2, 4), stdDev: round(Math.sqrt(v2), 4) },
    statistic: round(tStat, 4),
    df: round(df, 2),
    pValue,
    ciLower: round(diff - tCrit * se, 4),
    ciUpper: round(diff + tCrit * se, 4),
    alpha,
    significant: sig,
    plainConclusion: sig
      ? `There is a statistically significant difference in "${params.variable}" between "${labelA}" (mean = ${round(m1, 3)}) and "${labelB}" (mean = ${round(m2, 3)}), p = ${pValue}.`
      : `No statistically significant difference was found in "${params.variable}" between "${labelA}" (mean = ${round(m1, 3)}) and "${labelB}" (mean = ${round(m2, 3)}) at α = ${alpha} (p = ${pValue}).`,
  };
}

// Explicit optional sample dataset CSV (only created when a user clicks "Try sample dataset")
export function getSamplePlantGrowthCsv(): string {
  return [
    'trial_id,sunlight_hours_per_day,soil_moisture_pct,temperature_c,fertilizer_g,plant_height_cm,leaf_count',
    '1,2.0,45,21.5,0.5,8.2,5',
    '2,2.5,48,22.0,0.5,9.4,6',
    '3,3.0,50,22.1,1.0,11.6,7',
    '4,3.5,52,22.8,1.0,13.1,8',
    '5,4.0,55,23.0,1.2,14.8,9',
    '6,4.5,54,23.4,1.2,15.9,9',
    '7,5.0,58,23.5,1.5,18.2,11',
    '8,5.5,60,24.0,1.5,19.7,12',
    '9,6.0,62,24.2,2.0,22.4,13',
    '10,6.5,61,24.5,2.0,23.8,14',
    '11,7.0,64,24.8,2.2,25.6,15',
    '12,7.5,63,25.0,2.2,26.9,16',
    '13,8.0,66,25.3,2.5,29.1,17',
    '14,8.5,65,25.5,2.5,30.2,18',
    '15,9.0,68,26.0,3.0,32.5,19',
    '16,3.2,49,21.8,0.8,11.9,7',
    '17,4.8,56,23.1,1.4,17.4,10',
    '18,6.2,60,24.1,1.8,21.8,13',
    '19,7.8,67,25.1,2.4,28.4,17',
    '20,5.2,57,23.6,1.6,18.9,11',
    '21,2.8,47,21.9,0.6,10.2,6',
    '22,6.8,63,24.7,2.1,24.9,15',
    '23,8.2,64,25.4,2.6,29.5,18',
    '24,4.2,53,22.9,1.1,14.5,8',
    '25,5.8,59,23.9,1.7,20.8,12',
    '26,7.2,65,24.9,2.3,26.3,16',
    '27,3.8,51,22.6,0.9,13.6,8',
    '28,9.2,69,26.2,3.0,33.1,20',
    '29,6.4,61,24.3,1.9,22.9,14',
    '30,5.4,58,23.7,1.5,19.1,11',
  ].join('\n');
}
