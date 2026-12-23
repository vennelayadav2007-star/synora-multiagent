import { useEffect, useRef, useState } from 'react';
import {
  UploadCloud,
  BarChart3,
  AlertCircle,
  Sparkles,
  Download,
  FlaskConical,
  TrendingUp,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { InfoTip } from '../components/InfoTip';
import { api } from '../lib/api';
import { downloadAnalysisReportMarkdown } from '../lib/exportReport';
import type { HypothesisTestResult, ProjectDetailResponse } from '../types';
import type { NavRoute } from './HomeDashboard';

interface DataAnalysisPageProps {
  detail: ProjectDetailResponse | null;
  onDataUploaded: () => void;
  onNavigate: (route: NavRoute) => void;
}

function corrCellColor(r: number): { bg: string; color: string } {
  const abs = Math.abs(r);
  if (r >= 0) {
    if (abs >= 0.7) return { bg: '#648DE5', color: '#FFFFFF' };
    if (abs >= 0.4) return { bg: '#A9C2F3', color: '#243652' };
    if (abs >= 0.15) return { bg: '#E8F0FF', color: '#344256' };
    return { bg: '#F8FAFF', color: '#627084' };
  }
  if (abs >= 0.7) return { bg: '#E29155', color: '#FFFFFF' };
  if (abs >= 0.4) return { bg: '#F3C39E', color: '#4B280E' };
  if (abs >= 0.15) return { bg: '#FFF0E3', color: '#7D4216' };
  return { bg: '#F8FAFF', color: '#627084' };
}

export function DataAnalysisPage({ detail, onDataUploaded, onNavigate }: DataAnalysisPageProps) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [testType, setTestType] = useState<'correlation_t' | 'one_sample_t' | 'welch_t'>('correlation_t');
  const [testVar, setTestVar] = useState('');
  const [secondVar, setSecondVar] = useState('');
  const [groupCol, setGroupCol] = useState('');
  const [hypMean, setHypMean] = useState('0');
  const [alpha, setAlpha] = useState('0.05');
  const [runningTest, setRunningTest] = useState(false);
  const [testResults, setTestResults] = useState<HypothesisTestResult[]>([]);

  const [aiText, setAiText] = useState<string | null>(detail?.stats?.aiExplanation ?? null);
  const [explaining, setExplaining] = useState(false);

  useEffect(() => {
    const nums = detail?.stats?.numericColumns ?? [];
    const cats = detail?.stats?.categoricalColumns ?? [];
    setTestVar(nums[0] ?? '');
    setSecondVar(nums[1] ?? nums[0] ?? '');
    setGroupCol(cats[0] ?? '');
    setAiText(detail?.stats?.aiExplanation ?? null);
    setTestResults([]);
  }, [detail?.project.id, detail?.stats?.datasetId]);

  if (!detail) {
    return (
      <div className="synora-card p-10 text-center max-w-xl mx-auto mt-6">
        <BarChart3 className="w-10 h-10 text-[#48AFA0] mx-auto mb-3" />
        <h1 className="font-display text-xl font-bold text-[#344256]">Select a project to analyze data</h1>
        <p className="text-sm text-[#627084] mt-1.5">
          Create a research project with a CSV or Excel file to inspect statistics, correlations, hypothesis tests, and AI insights.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('new')}
          className="mt-5 rounded-xl bg-[#648DE5] hover:bg-[#4F78D3] text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
        >
          Start New Research
        </button>
      </div>
    );
  }

  const handleUpload = async (file: File) => {
    setError(null);
    setUploading(true);
    try {
      await api.uploadDataset(file, detail.project.id);
      onDataUploaded();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSample = async () => {
    setError(null);
    setUploading(true);
    try {
      await api.loadSampleDataset(detail.project.id);
      onDataUploaded();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load sample data.');
    } finally {
      setUploading(false);
    }
  };

  const handleRunTest = async () => {
    if (!testVar) return;
    setError(null);
    setRunningTest(true);
    try {
      const res = await api.runHypothesisTest(detail.project.id, {
        testType,
        variable: testVar,
        secondVariable: testType === 'correlation_t' ? secondVar : undefined,
        groupColumn: testType === 'welch_t' ? groupCol : undefined,
        hypothesizedMean: testType === 'one_sample_t' ? Number(hypMean) : undefined,
        alpha: Number(alpha) || 0.05,
      });
      setTestResults((prev) => [res, ...prev]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hypothesis test could not run.');
    } finally {
      setRunningTest(false);
    }
  };

  const handleExplain = async () => {
    setError(null);
    setExplaining(true);
    try {
      const res = await api.explainDataAnalysis(detail.project.id);
      setAiText(res.explanation);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate AI explanation.');
    } finally {
      setExplaining(false);
    }
  };

  const { dataset, stats } = detail;

  if (!dataset || !stats) {
    return (
      <div className="space-y-5 max-w-2xl mx-auto">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#344256]">Data Analysis</h1>
          <p className="text-sm text-[#627084] mt-1">
            Upload a dataset for <strong>{detail.project.title}</strong> to compute descriptive stats and correlations.
          </p>
        </div>
        {error && (
          <div className="rounded-xl bg-[#FEECEB] p-3.5 text-xs text-[#B42318] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}
        <div className="synora-card p-10 text-center space-y-4">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleUpload(f);
            }}
          />
          <div className="w-14 h-14 rounded-2xl bg-[#DDF5ED] text-[#27766A] flex items-center justify-center mx-auto">
            <UploadCloud className="w-7 h-7" />
          </div>
          <h2 className="font-display text-lg font-semibold text-[#344256]">No dataset attached yet</h2>
          <p className="text-sm text-[#627084] max-w-md mx-auto">
            Upload your own CSV or Excel file to see row counts, missing values, duplicates, outliers, correlation heatmap, hypothesis tests, and AI explanations.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="rounded-xl bg-[#648DE5] hover:bg-[#4F78D3] text-white px-5 py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              {uploading ? 'Processing...' : 'Upload CSV / Excel'}
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={() => void handleSample()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#EEE9FF] hover:bg-[#E1D8FD] text-[#5B4A9E] px-4 py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-60"
            >
              <Sparkles className="w-4 h-4" />
              Try sample data
            </button>
          </div>
        </div>
      </div>
    );
  }

  const displayedExplanation = aiText ?? stats.aiExplanation ?? null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#344256]">
            Advanced Data Analysis
          </h1>
          <p className="text-sm text-[#627084] mt-1">
            Inspecting <strong>{dataset.originalName}</strong>
            {dataset.isSample ? ' (explicitly loaded demo sample)' : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleExplain()}
            disabled={explaining}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#EEE9FF] hover:bg-[#DFD6FC] text-[#5B4A9E] px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {explaining ? 'Analyzing...' : 'AI Explanation'}
          </button>
          <button
            type="button"
            onClick={() =>
              downloadAnalysisReportMarkdown(
                detail.project.title,
                dataset.originalName,
                displayedExplanation ? { ...stats, aiExplanation: displayedExplanation } : stats,
                testResults
              )
            }
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#DDF5ED] hover:bg-[#C6EEDF] text-[#27766A] px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download Report
          </button>
          <button
            type="button"
            onClick={() => onNavigate('experiments')}
            className="rounded-xl bg-[#E8F0FF] hover:bg-[#D8E5FE] text-[#3A5BA0] px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            OLS Regression
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-[#FEECEB] border border-[#F5C2BE] p-3.5 text-xs text-[#B42318] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        {[
          { label: 'Rows', value: stats.rowCount, note: `${stats.cleanedRows} complete` },
          { label: 'Columns', value: stats.columnCount, note: `${stats.numericColumns.length} numeric` },
          { label: 'Missing Values', value: stats.missingTotal, note: stats.missingTotal === 0 ? 'None found' : 'Check quality' },
          { label: 'Duplicates', value: stats.duplicateCount ?? 0, note: (stats.duplicateCount ?? 0) === 0 ? 'All unique' : 'Review rows' },
          { label: 'IQR Outliers', value: stats.outlierTotal ?? 0, note: 'Across numeric cols' },
          { label: 'Correlations', value: stats.topCorrelations.length, note: 'Pairs tested' },
        ].map((k) => (
          <div key={k.label} className="synora-card p-4">
            <p className="text-[11px] text-[#627084]">{k.label}</p>
            <p className="mt-1 font-display text-2xl font-bold text-[#344256] tabular-nums">{k.value}</p>
            <p className="mt-0.5 text-[11px] text-[#7B8798]">{k.note}</p>
          </div>
        ))}
      </div>

      {/* AI Explanation Card */}
      {displayedExplanation && (
        <section className="synora-card p-5 border-[#DCD3FB] bg-[#FAF8FF]/95 space-y-2">
          <p className="text-xs font-semibold text-[#5B4A9E] flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" />
            AI Analytical Explanation
          </p>
          <p className="text-sm text-[#344256] leading-relaxed whitespace-pre-line">
            {displayedExplanation}
          </p>
        </section>
      )}

      {/* Auto Trends & Preprocessing Suggestions */}
      {((stats.autoTrends?.length ?? 0) > 0 || (stats.preprocessingSuggestions?.length ?? 0) > 0) && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="synora-card p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-[#344256] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#48AFA0]" />
              Automatic Patterns &amp; Trends
            </h2>
            {(stats.autoTrends?.length ?? 0) === 0 ? (
              <p className="text-xs text-[#7B8798]">No strong automated patterns detected.</p>
            ) : (
              <ul className="space-y-2 text-xs text-[#344256]">
                {stats.autoTrends?.map((trend, idx) => (
                  <li key={idx} className="flex items-start gap-2 rounded-xl bg-[#F4FBF8] border border-[#DDF5ED] p-3">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#27766A] shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{trend}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="synora-card p-6 space-y-3">
            <h2 className="font-display text-base font-semibold text-[#344256] flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#9A5420]" />
              Data Quality &amp; Preprocessing Suggestions
            </h2>
            {(stats.preprocessingSuggestions?.length ?? 0) === 0 ? (
              <p className="text-xs text-[#27766A]">No quality warnings found — dataset looks clean.</p>
            ) : (
              <ul className="space-y-2 text-xs">
                {stats.preprocessingSuggestions?.map((s, idx) => (
                  <li
                    key={idx}
                    className={`rounded-xl p-3 border ${
                      s.severity === 'action'
                        ? 'bg-[#FEECEB] border-[#F5C2BE] text-[#8A1C13]'
                        : s.severity === 'warning'
                        ? 'bg-[#FFF0E3] border-[#F2D3B5] text-[#7D4216]'
                        : 'bg-[#F8FAFF] border-[#E8EDF5] text-[#344256]'
                    }`}
                  >
                    <p className="font-semibold">
                      {s.column}: {s.issue}
                    </p>
                    <p className="mt-0.5 opacity-90">{s.recommendation}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* Interactive Hypothesis Testing */}
      {stats.numericColumns.length >= 1 && (
        <section className="synora-card p-6 space-y-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#344256] flex items-center gap-2">
              <FlaskConical className="w-4 h-4 text-[#648DE5]" />
              Interactive Hypothesis Testing
            </h2>
            <p className="text-xs text-[#627084] mt-0.5">
              Run Welch&apos;s t-test, one-sample t-test, or Pearson correlation significance test directly on your dataset.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 bg-[#F8FAFF] border border-[#EEF2F8] rounded-2xl p-4">
            <div>
              <label className="block text-[11px] font-semibold text-[#344256] mb-1">Test Type</label>
              <select
                value={testType}
                onChange={(e) => setTestType(e.target.value as 'correlation_t' | 'one_sample_t' | 'welch_t')}
                className="w-full rounded-xl border border-[#E8EDF5] bg-white px-2.5 py-2 text-xs text-[#344256]"
              >
                <option value="correlation_t">Correlation t-test</option>
                <option value="one_sample_t">One-Sample t-test</option>
                <option value="welch_t">Welch Two-Group t-test</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-[#344256] mb-1">Variable (numeric)</label>
              <select
                value={testVar}
                onChange={(e) => setTestVar(e.target.value)}
                className="w-full rounded-xl border border-[#E8EDF5] bg-white px-2.5 py-2 text-xs text-[#344256]"
              >
                {stats.numericColumns.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            {testType === 'correlation_t' && (
              <div>
                <label className="block text-[11px] font-semibold text-[#344256] mb-1">Second Variable</label>
                <select
                  value={secondVar}
                  onChange={(e) => setSecondVar(e.target.value)}
                  className="w-full rounded-xl border border-[#E8EDF5] bg-white px-2.5 py-2 text-xs text-[#344256]"
                >
                  {stats.numericColumns.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
            )}
            {testType === 'one_sample_t' && (
              <div>
                <label className="block text-[11px] font-semibold text-[#344256] mb-1">Hypothesized Mean</label>
                <input
                  type="number"
                  step="any"
                  value={hypMean}
                  onChange={(e) => setHypMean(e.target.value)}
                  className="w-full rounded-xl border border-[#E8EDF5] bg-white px-2.5 py-2 text-xs text-[#344256]"
                />
              </div>
            )}
            {testType === 'welch_t' && (
              <div>
                <label className="block text-[11px] font-semibold text-[#344256] mb-1">Group Column</label>
                <select
                  value={groupCol}
                  onChange={(e) => setGroupCol(e.target.value)}
                  className="w-full rounded-xl border border-[#E8EDF5] bg-white px-2.5 py-2 text-xs text-[#344256]"
                >
                  {stats.categoricalColumns.length === 0 ? (
                    <option value="">No categorical columns</option>
                  ) : (
                    stats.categoricalColumns.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))
                  )}
                </select>
              </div>
            )}
            <div>
              <label className="block text-[11px] font-semibold text-[#344256] mb-1">Alpha (α)</label>
              <input
                type="number"
                step="0.01"
                min="0.001"
                max="0.2"
                value={alpha}
                onChange={(e) => setAlpha(e.target.value)}
                className="w-full rounded-xl border border-[#E8EDF5] bg-white px-2.5 py-2 text-xs text-[#344256]"
              />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                disabled={runningTest || (testType === 'welch_t' && !groupCol)}
                onClick={() => void handleRunTest()}
                className="w-full rounded-xl bg-[#648DE5] hover:bg-[#4F78D3] text-white px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                {runningTest ? 'Testing...' : 'Run Test'}
              </button>
            </div>
          </div>

          {testResults.length > 0 && (
            <div className="space-y-3">
              {testResults.map((res, idx) => (
                <div key={idx} className="rounded-xl border border-[#E8EDF5] bg-white p-4 space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold text-[#344256]">{res.title}</p>
                    <span
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                        res.significant
                          ? 'bg-[#DDF5ED] text-[#27766A]'
                          : 'bg-[#F1F5FC] text-[#627084]'
                      }`}
                    >
                      {res.significant ? 'Statistically Significant' : 'Not Significant'}
                    </span>
                  </div>
                  <p className="font-mono text-[#627084] tabular-nums">
                    stat = {res.statistic} · df = {res.df} · p = {res.pValue} · 95% CI [{res.ciLower}, {res.ciUpper}] · α = {res.alpha}
                  </p>
                  <p className="text-[#344256] leading-relaxed">{res.plainConclusion}</p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Descriptive Statistics Table */}
      <section className="synora-card p-6 space-y-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#344256] flex items-center">
            Descriptive Statistics
            <InfoTip
              title="Descriptive Statistics"
              text="A summary of each column: mean, median, standard deviation, skewness (asymmetry), and IQR outlier count."
            />
          </h2>
          <p className="text-xs text-[#627084] mt-0.5">
            Calculated accurately from all uploaded rows.
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[#E8EDF5]">
          <table className="w-full text-xs">
            <thead className="bg-[#F8FAFF] border-b border-[#E8EDF5]">
              <tr>
                <th className="px-4 py-2.5 text-left font-semibold text-[#344256]">Column</th>
                <th className="px-3 py-2.5 text-left font-semibold text-[#344256]">Type</th>
                <th className="px-3 py-2.5 text-right font-semibold text-[#344256]">Missing</th>
                <th className="px-3 py-2.5 text-right font-semibold text-[#344256]">Mean</th>
                <th className="px-3 py-2.5 text-right font-semibold text-[#344256]">Median</th>
                <th className="px-3 py-2.5 text-right font-semibold text-[#344256]">Std Dev</th>
                <th className="px-3 py-2.5 text-right font-semibold text-[#344256]">Min</th>
                <th className="px-3 py-2.5 text-right font-semibold text-[#344256]">Max</th>
                <th className="px-3 py-2.5 text-right font-semibold text-[#344256]">Skew</th>
                <th className="px-3 py-2.5 text-right font-semibold text-[#344256]">Outliers</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F8]">
              {stats.descriptives.map((c) => (
                <tr key={c.name} className="hover:bg-[#F8FAFF]">
                  <td className="px-4 py-2.5 font-medium text-[#344256]">{c.name}</td>
                  <td className="px-3 py-2.5 text-[#627084]">{c.type}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#627084]">{c.missingCount}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#344256]">{c.mean ?? '—'}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#344256]">{c.median ?? '—'}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#627084]">{c.stdDev ?? '—'}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#627084]">{c.min ?? '—'}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#627084]">{c.max ?? '—'}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#627084]">{c.skewness ?? '—'}</td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#627084]">{c.outlierCount ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Correlation Heatmap + Strongest Pairs */}
      {stats.correlationMatrix.labels.length >= 2 && (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-7 synora-card p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#344256] flex items-center">
                Correlation Matrix
                <InfoTip
                  title="Correlation"
                  text="Shows how two factors are related on a scale from -1 to +1. Values close to +1 move up together; close to -1 move in opposite directions."
                />
              </h2>
              <p className="text-xs text-[#627084] mt-0.5">
                Blue shows positive relationships; warm peach shows negative relationships.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-separate border-spacing-1 text-[11px]">
                <thead>
                  <tr>
                    <th />
                    {stats.correlationMatrix.labels.map((label) => (
                      <th key={label} className="p-1.5 font-medium text-[#627084] max-w-[90px] truncate">
                        {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {stats.correlationMatrix.labels.map((rowLabel, i) => (
                    <tr key={rowLabel}>
                      <th className="p-1.5 text-left font-medium text-[#344256] whitespace-nowrap">{rowLabel}</th>
                      {stats.correlationMatrix.values[i].map((val, j) => {
                        const style = corrCellColor(val);
                        return (
                          <td
                            key={`${i}-${j}`}
                            style={{ backgroundColor: style.bg, color: style.color }}
                            className="p-2 text-center font-mono font-semibold rounded-lg tabular-nums"
                          >
                            {val.toFixed(2)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="xl:col-span-5 synora-card p-6 space-y-3">
            <h2 className="font-display text-lg font-semibold text-[#344256]">
              Strongest Relationships
            </h2>
            <p className="text-xs text-[#627084]">
              Ranked by strength with exact two-tailed p-values.
            </p>
            <div className="divide-y divide-[#EEF2F8]">
              {stats.topCorrelations.slice(0, 7).map((pair) => (
                <div key={`${pair.x}-${pair.y}`} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-medium text-[#344256] truncate">
                      {pair.x} &amp; {pair.y}
                    </p>
                    <p className="text-[11px] text-[#7B8798]">
                      {pair.strength} {pair.direction.toLowerCase()} · p = {pair.pValue} · n = {pair.n}
                    </p>
                  </div>
                  <span
                    className={`font-mono font-bold tabular-nums shrink-0 ${
                      pair.r >= 0 ? 'text-[#3A5BA0]' : 'text-[#9A5420]'
                    }`}
                  >
                    r = {pair.r.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Variable Distributions */}
      {stats.distributions.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {stats.distributions.map((dist) => (
            <div key={dist.column} className="synora-card p-5">
              <h3 className="text-sm font-semibold text-[#344256] mb-1">Distribution: {dist.column}</h3>
              <p className="text-[11px] text-[#7B8798] mb-3">How often values fall into each range</p>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dist.bins} margin={{ top: 6, right: 8, left: -20, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F8" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: '#627084', fontSize: 10 }} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fill: '#627084', fontSize: 10 }} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E8EDF5',
                        borderRadius: '10px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="count" name="Rows" fill="#9B89E0" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Dataset Preview */}
      <section className="synora-card p-6 space-y-3">
        <h2 className="font-display text-lg font-semibold text-[#344256]">Dataset Preview</h2>
        <p className="text-xs text-[#627084]">First {dataset.previewRows.length} rows of your uploaded file.</p>
        <div className="overflow-x-auto rounded-xl border border-[#E8EDF5]">
          <table className="w-full text-xs">
            <thead className="bg-[#F8FAFF] border-b border-[#E8EDF5]">
              <tr>
                {dataset.columns.map((c) => (
                  <th key={c.name} className="px-3 py-2 text-left font-semibold text-[#344256] whitespace-nowrap">
                    {c.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEF2F8]">
              {dataset.previewRows.map((row, idx) => (
                <tr key={idx} className="hover:bg-[#F8FAFF]">
                  {dataset.columns.map((c) => (
                    <td key={c.name} className="px-3 py-2 text-[#344256] tabular-nums whitespace-nowrap">
                      {row[c.name] === null || row[c.name] === undefined ? (
                        <span className="text-[#9A5420]">Missing</span>
                      ) : (
                        String(row[c.name])
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

