import { useState, useEffect, useMemo } from 'react';
import {
  Play,
  Activity,
  CheckCircle2,
  Clock,
  AlertCircle,
  FlaskConical,
  RefreshCw,
  Trash2,
  Download,
  History,
  FileCheck2,
  Columns2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  ComposedChart,
  Scatter,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ScatterChart,
  ReferenceLine,
} from 'recharts';
import { AgentIcon, getAgentStatusDisplay } from '../components/AgentIcon';
import { InfoTip } from '../components/InfoTip';
import { api } from '../lib/api';
import { downloadReproducibilityReportMarkdown } from '../lib/exportReport';
import { AGENT_ROSTER, type ProjectDetailResponse, type StatsAnalysisResult } from '../types';
import type { NavRoute } from './HomeDashboard';

interface ExperimentsPageProps {
  detail: ProjectDetailResponse | null;
  onStartRun: () => void;
  onStatsUpdated: (stats: StatsAnalysisResult) => void;
  onRefreshDetail?: (id: string) => void;
  onNavigate: (route: NavRoute) => void;
  startingRun: boolean;
}

type ExpTab = 'monitor' | 'regression' | 'history' | 'reproducibility';

export function ExperimentsPage({
  detail,
  onStartRun,
  onStatsUpdated,
  onRefreshDetail,
  onNavigate,
  startingRun,
}: ExperimentsPageProps) {
  const stats = detail?.stats ?? null;
  const numericCols = stats?.numericColumns ?? [];

  const [tab, setTab] = useState<ExpTab>('monitor');
  const [target, setTarget] = useState(stats?.regression?.target ?? '');
  const [predictors, setPredictors] = useState<string[]>(stats?.regression?.predictors ?? []);
  const [recomputing, setRecomputing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (stats?.regression) {
      setTarget(stats.regression.target);
      setPredictors(stats.regression.predictors);
    } else if (stats && stats.numericColumns.length >= 2) {
      setTarget(stats.numericColumns[stats.numericColumns.length - 1]);
      setPredictors([stats.numericColumns[0]]);
    }
  }, [detail?.project.id, stats?.computedAt]);

  useEffect(() => {
    setCompareIds([]);
  }, [detail?.project.id]);

  const experiments = detail?.experiments ?? [];
  const selectedExps = useMemo(
    () => experiments.filter((e) => compareIds.includes(e.id)),
    [experiments, compareIds]
  );

  const metricKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const e of selectedExps) {
      for (const k of Object.keys(e.metrics)) keys.add(k);
    }
    return [...keys];
  }, [selectedExps]);

  if (!detail) {
    return (
      <div className="synora-card p-10 text-center max-w-xl mx-auto mt-6">
        <div className="w-12 h-12 rounded-2xl bg-[#E8F0FF] text-[#648DE5] flex items-center justify-center mx-auto mb-3">
          <FlaskConical className="w-6 h-6" />
        </div>
        <h1 className="font-display text-xl font-bold text-[#344256]">No research project selected</h1>
        <p className="text-sm text-[#627084] mt-1.5">
          Start a new project to watch all seven AI agents live, compare experiments, and export reproducibility reports.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('new')}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#648DE5] hover:bg-[#4F78D3] text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
        >
          Start New Research
        </button>
      </div>
    );
  }

  const { project, agentRuns, activities } = detail;
  const isRunning = project.status === 'running';
  const activeMeta = project.activeAgent ? AGENT_ROSTER.find((a) => a.id === project.activeAgent) : null;
  const completedCount = agentRuns.filter((r) => r.status === 'completed').length;
  const verifiedCitationsCount = (detail.citations ?? []).filter((c) => c.status === 'verified').length;

  const togglePredictor = (col: string) => {
    if (col === target) return;
    setPredictors((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
    );
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  };

  const handleRunRegression = async () => {
    if (!target || predictors.length === 0) {
      setError('Pick one outcome variable and at least one factor to test.');
      return;
    }
    setError(null);
    setRecomputing(true);
    try {
      const updated = await api.runRegression(project.id, target, predictors);
      onStatsUpdated(updated);
      if (onRefreshDetail) onRefreshDetail(project.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not run regression.');
    } finally {
      setRecomputing(false);
    }
  };

  const handleDeleteExp = async (expId: string) => {
    setDeletingId(expId);
    setError(null);
    try {
      await api.deleteExperiment(expId);
      setCompareIds((prev) => prev.filter((id) => id !== expId));
      if (onRefreshDetail) onRefreshDetail(project.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete experiment record.');
    } finally {
      setDeletingId(null);
    }
  };

  const regressionLineData = stats?.regression
    ? [...stats.regression.scatterPoints].sort((a, b) => a.x - b.x)
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#344256]">
            Experiments &amp; Reproducibility
          </h1>
          <p className="text-sm text-[#627084] mt-1">
            Monitor live runs, run OLS regressions, compare logged experiments, and export reproducibility records for{' '}
            <strong className="text-[#344256]">{project.title}</strong>.
          </p>
        </div>

        <button
          type="button"
          onClick={onStartRun}
          disabled={isRunning || startingRun}
          className="inline-flex items-center gap-2 rounded-xl bg-[#648DE5] hover:bg-[#4F78D3] text-white px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap self-start"
        >
          <Play className="w-3.5 h-3.5" />
          {isRunning ? 'Workflow Running...' : project.status === 'completed' ? 'Re-run All 7 Agents' : 'Start Research'}
        </button>
      </div>

      {/* Segmented Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#EEF2F9]">
        {[
          { id: 'monitor' as ExpTab, label: 'Live Monitor' },
          { id: 'regression' as ExpTab, label: 'OLS Regression' },
          { id: 'history' as ExpTab, label: `History & Compare (${experiments.length})` },
          { id: 'reproducibility' as ExpTab, label: 'Reproducibility Report' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === t.id ? 'bg-white text-[#344256] shadow-sm' : 'text-[#627084]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-xl bg-[#FEECEB] border border-[#F5C2BE] p-3.5 text-xs text-[#B42318] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}

      {/* TAB 1: Live Monitor */}
      {tab === 'monitor' && (
        <section className="synora-card p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  project.status === 'completed'
                    ? 'bg-[#DDF5ED] text-[#27766A]'
                    : project.status === 'failed'
                    ? 'bg-[#FEECEB] text-[#B42318]'
                    : 'bg-[#E8F0FF] text-[#3A5BA0]'
                }`}
              >
                {project.status === 'completed' ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : project.status === 'failed' ? (
                  <AlertCircle className="w-5 h-5" />
                ) : (
                  <Activity className="w-5 h-5" />
                )}
              </div>
              <div>
                <h2 className="font-display text-base font-semibold text-[#344256]">
                  {project.currentStage}
                </h2>
                <p className="text-xs text-[#627084] mt-0.5 flex items-center gap-2">
                  {isRunning && (
                    <span className="inline-block w-2 h-2 rounded-full bg-[#648DE5] animate-pulse" aria-hidden="true" />
                  )}
                  <span>
                    {activeMeta ? `Working now: ${activeMeta.name}` : isRunning ? 'Coordinating team...' : `${completedCount} of 7 agents completed`}
                  </span>
                </p>
              </div>
            </div>
            <span className="font-mono text-2xl font-bold text-[#344256] tabular-nums">
              {project.progress}%
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-[#EEF2F8] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-500 ease-out"
              style={{
                width: `${project.progress}%`,
                background:
                  project.status === 'completed'
                    ? '#48AFA0'
                    : project.status === 'failed'
                    ? '#E07A7A'
                    : 'linear-gradient(90deg, #648DE5 0%, #9B89E0 100%)',
              }}
            />
          </div>

          {project.status === 'failed' && (
            <div className="rounded-xl bg-[#FEECEB] border border-[#F5C2BE] p-3.5 text-xs text-[#B42318] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">The workflow stopped with an error</p>
                <p className="mt-0.5">{project.currentStage}</p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
            <div className="lg:col-span-7 space-y-2">
              <h3 className="text-xs font-semibold text-[#7B8798] mb-2">Team Progress</h3>
              {AGENT_ROSTER.map((meta) => {
                const run = agentRuns.find((r) => r.agentId === meta.id);
                const status = run?.status ?? 'waiting';
                const st = getAgentStatusDisplay(status);
                const StatusIcon = st.icon;
                return (
                  <div
                    key={meta.id}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border ${
                      status === 'working'
                        ? 'bg-[#F2F6FF] border-[#C9DBFB]'
                        : 'bg-[#F8FAFF] border-[#EEF2F8]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: meta.accentBg, color: meta.accentText }}
                      >
                        <AgentIcon agentId={meta.id} className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#344256] truncate">{meta.name}</p>
                        <p className="text-[11px] text-[#627084] truncate">
                          {run?.summary || meta.shortDescription}
                        </p>
                      </div>
                    </div>
                    <span className={`inline-flex items-center gap-1 text-[11px] font-semibold shrink-0 ${st.colorClass}`}>
                      <StatusIcon className={`w-3.5 h-3.5 ${status === 'working' ? 'animate-spin' : ''}`} />
                      {st.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="lg:col-span-5 flex flex-col">
              <h3 className="text-xs font-semibold text-[#7B8798] mb-2">Live Activity Updates</h3>
              <div className="flex-1 rounded-xl bg-[#F8FAFF] border border-[#EEF2F8] p-3.5 max-h-[340px] overflow-y-auto space-y-2.5">
                {activities.length === 0 ? (
                  <p className="text-xs text-[#7B8798] py-8 text-center">
                    Start the workflow to see live progress messages here.
                  </p>
                ) : (
                  activities.map((a) => (
                    <div key={a.id} className="flex items-start gap-2 text-xs">
                      <Clock className="w-3.5 h-3.5 text-[#7B8798] mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p
                          className={
                            a.level === 'error'
                              ? 'text-[#B42318]'
                              : a.level === 'warning'
                              ? 'text-[#9A5420]'
                              : a.level === 'success'
                              ? 'text-[#27766A]'
                              : 'text-[#344256]'
                          }
                        >
                          {a.message}
                        </p>
                        <p className="text-[10px] text-[#7B8798]">
                          {new Date(a.createdAt).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* TAB 2: OLS Regression */}
      {tab === 'regression' &&
        (stats && numericCols.length >= 2 ? (
          <section className="synora-card p-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#344256] flex items-center">
                  Statistical Experiment: OLS Regression
                  <InfoTip
                    title="OLS Regression"
                    text="Ordinary Least Squares regression studies how one outcome changes when one or more other factors change, and measures how well the straight-line trend fits your data. Every run is automatically saved to Experiment History."
                  />
                </h2>
                <p className="text-xs text-[#627084] mt-0.5">
                  Choose what you want to predict and which factors to test. Each run is logged for reproducibility.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleRunRegression()}
                disabled={recomputing}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#648DE5] hover:bg-[#4F78D3] text-white px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${recomputing ? 'animate-spin' : ''}`} />
                {recomputing ? 'Calculating...' : 'Run & Log Regression'}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 bg-[#F8FAFF] border border-[#EEF2F8] rounded-2xl p-4">
              <div className="md:col-span-4">
                <label className="block text-xs font-semibold text-[#344256] mb-1.5">
                  Outcome to predict (Y)
                </label>
                <select
                  value={target}
                  onChange={(e) => {
                    const newTarget = e.target.value;
                    setTarget(newTarget);
                    setPredictors((prev) => prev.filter((p) => p !== newTarget));
                  }}
                  className="w-full rounded-xl border border-[#E8EDF5] bg-white px-3 py-2 text-xs text-[#344256] focus:outline-none focus:border-[#648DE5]"
                >
                  {numericCols.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-8">
                <p className="text-xs font-semibold text-[#344256] mb-1.5">Factors to test (X)</p>
                <div className="flex flex-wrap gap-2">
                  {numericCols
                    .filter((c) => c !== target)
                    .map((c) => {
                      const checked = predictors.includes(c);
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => togglePredictor(c)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                            checked
                              ? 'bg-[#E8F0FF] border-[#648DE5] text-[#3A5BA0]'
                              : 'bg-white border-[#E8EDF5] text-[#627084] hover:border-[#CFDDF8]'
                          }`}
                        >
                          {c}
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>

            {stats.regression && (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {[
                    { label: 'R-squared (R²)', value: `${(stats.regression.rSquared * 100).toFixed(1)}%` },
                    { label: 'Adjusted R²', value: `${(stats.regression.adjRSquared * 100).toFixed(1)}%` },
                    { label: 'Overall p-value', value: String(stats.regression.fPValue) },
                    { label: 'Complete Rows (n)', value: String(stats.regression.n) },
                  ].map((m) => (
                    <div key={m.label} className="rounded-xl border border-[#E8EDF5] bg-white p-4">
                      <p className="text-[11px] font-medium text-[#627084]">{m.label}</p>
                      <p className="mt-1.5 font-mono text-xl font-bold text-[#344256] tabular-nums">
                        {m.value}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="rounded-xl bg-[#F4FBF8] border border-[#DDF5ED] p-4 text-sm text-[#344256] leading-relaxed">
                  <strong className="text-[#27766A]">Plain-English summary: </strong>
                  {stats.regression.plainExplanation}
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="rounded-2xl border border-[#EEF2F8] bg-white p-4">
                    <h3 className="text-sm font-semibold text-[#344256] mb-1">Observed Data vs Model Fit</h3>
                    <p className="text-[11px] text-[#7B8798] mb-3">
                      {stats.regression.xAxisLabel} (X) vs {stats.regression.target} (Y)
                    </p>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={regressionLineData} margin={{ top: 10, right: 16, left: -12, bottom: 8 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F8" />
                          <XAxis dataKey="x" type="number" domain={['auto', 'auto']} tick={{ fontSize: 11, fill: '#627084' }} />
                          <YAxis tick={{ fontSize: 11, fill: '#627084' }} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#FFFFFF',
                              border: '1px solid #E8EDF5',
                              borderRadius: '12px',
                              fontSize: '12px',
                            }}
                          />
                          <Scatter name="Observed" dataKey="y" fill="#648DE5" />
                          <Line name="OLS Prediction" type="monotone" dataKey="predicted" stroke="#48AFA0" strokeWidth={2.5} dot={false} />
                        </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-[#EEF2F8] bg-white p-4">
                    <h3 className="text-sm font-semibold text-[#344256] mb-1">Residual Spread Check</h3>
                    <p className="text-[11px] text-[#7B8798] mb-3">Prediction error vs fitted value</p>
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <ScatterChart margin={{ top: 10, right: 16, left: -12, bottom: 8 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F8" />
                          <XAxis dataKey="predicted" name="Predicted" type="number" tick={{ fontSize: 11, fill: '#627084' }} />
                          <YAxis dataKey="residual" name="Residual" type="number" tick={{ fontSize: 11, fill: '#627084' }} />
                          <ReferenceLine y={0} stroke="#9A5420" strokeDasharray="4 4" />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#FFFFFF',
                              border: '1px solid #E8EDF5',
                              borderRadius: '12px',
                              fontSize: '12px',
                            }}
                          />
                          <Scatter name="Residuals" data={stats.regression.scatterPoints} fill="#9B89E0" />
                        </ScatterChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-[#E8EDF5]">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F8FAFF] border-b border-[#E8EDF5]">
                      <tr>
                        <th className="px-4 py-2.5 text-left font-semibold text-[#344256]">Variable</th>
                        <th className="px-4 py-2.5 text-right font-semibold text-[#344256]">Estimate</th>
                        <th className="px-4 py-2.5 text-right font-semibold text-[#344256]">Std. Error</th>
                        <th className="px-4 py-2.5 text-right font-semibold text-[#344256]">t-stat</th>
                        <th className="px-4 py-2.5 text-right font-semibold text-[#344256]">p-value</th>
                        <th className="px-4 py-2.5 text-right font-semibold text-[#344256]">95% CI</th>
                        <th className="px-4 py-2.5 text-left font-semibold text-[#344256]">Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EEF2F8] bg-white">
                      {stats.regression.coefficients.map((coef) => (
                        <tr key={coef.term} className="hover:bg-[#F8FAFF]">
                          <td className="px-4 py-2.5 font-medium text-[#344256]">{coef.term}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#344256]">{coef.estimate}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#627084]">{coef.stdError}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#627084]">{coef.tStat}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#344256]">{coef.pValue}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#627084]">
                            [{coef.ciLower}, {coef.ciUpper}]
                          </td>
                          <td className="px-4 py-2.5 text-[#344256]">
                            {coef.significant ? (
                              <span className="text-[#27766A] font-medium">p &lt; 0.05</span>
                            ) : (
                              <span className="text-[#7B8798]">Not significant</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        ) : (
          <div className="synora-card p-10 text-center space-y-3">
            <FlaskConical className="w-10 h-10 text-[#648DE5] mx-auto" />
            <h2 className="font-display text-base font-semibold text-[#344256]">
              Upload a dataset with at least 2 numeric columns
            </h2>
            <p className="text-xs text-[#627084]">
              Go to Data Analysis to attach a CSV or Excel file before running OLS regression.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('data')}
              className="rounded-xl bg-[#648DE5] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Open Data Analysis
            </button>
          </div>
        ))}

      {/* TAB 3: Experiment History & Compare */}
      {tab === 'history' && (
        <div className="space-y-5">
          {selectedExps.length >= 2 && (
            <section className="synora-card p-6 space-y-3 border-[#DCD3FB] bg-[#FAF8FF]/95">
              <div className="flex items-center gap-2">
                <Columns2 className="w-4 h-4 text-[#5B4A9E]" />
                <h2 className="font-display text-base font-semibold text-[#344256]">
                  Side-by-Side Experiment Comparison ({selectedExps.length})
                </h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[#E5DFFD]">
                      <th className="p-2.5 text-left font-semibold text-[#627084]">Metric / Config</th>
                      {selectedExps.map((e) => (
                        <th key={e.id} className="p-2.5 text-left font-semibold text-[#344256]">
                          {e.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EEEAFD]">
                    <tr>
                      <td className="p-2.5 text-[#627084]">Dataset Checksum</td>
                      {selectedExps.map((e) => (
                        <td key={e.id} className="p-2.5 font-mono text-[#344256]">
                          {e.datasetChecksum ?? '—'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="p-2.5 text-[#627084]">Recorded At</td>
                      {selectedExps.map((e) => (
                        <td key={e.id} className="p-2.5 text-[#344256]">
                          {new Date(e.createdAt).toLocaleString()}
                        </td>
                      ))}
                    </tr>
                    {metricKeys.map((mk) => (
                      <tr key={mk}>
                        <td className="p-2.5 font-medium text-[#627084]">{mk}</td>
                        {selectedExps.map((e) => (
                          <td key={e.id} className="p-2.5 font-mono font-semibold text-[#344256] tabular-nums">
                            {e.metrics[mk] === null || e.metrics[mk] === undefined
                              ? '—'
                              : String(e.metrics[mk])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <section className="synora-card p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-[#344256] flex items-center gap-2">
                  <History className="w-4 h-4 text-[#648DE5]" />
                  Saved Experiment History
                </h2>
                <p className="text-xs text-[#627084] mt-0.5">
                  Select 2–4 logged runs to compare metrics, configurations, and dataset checksums.
                </p>
              </div>
            </div>

            {experiments.length === 0 ? (
              <p className="text-xs text-[#7B8798] py-8 text-center">
                No experiments logged yet. Run the AI workflow or OLS Regression tab to record reproducible experiment entries.
              </p>
            ) : (
              <div className="space-y-3">
                {experiments.map((exp) => {
                  const checked = compareIds.includes(exp.id);
                  return (
                    <div
                      key={exp.id}
                      className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                        checked ? 'border-[#648DE5] bg-[#F4F7FF]' : 'border-[#E8EDF5] bg-white'
                      }`}
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCompare(exp.id)}
                          aria-label={`Select ${exp.name} to compare`}
                          className="mt-1 w-4 h-4 accent-[#648DE5] cursor-pointer shrink-0"
                        />
                        <div className="min-w-0 space-y-1 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-[#344256]">{exp.name}</p>
                            <span className="rounded-md bg-[#EEF2F9] px-2 py-0.5 text-[10px] font-semibold text-[#3A5BA0]">
                              {exp.experimentType}
                            </span>
                          </div>
                          <p className="text-[#627084]">
                            {exp.datasetName ?? 'No dataset'}
                            {exp.datasetChecksum ? ` · SHA-256: ${exp.datasetChecksum}` : ''}
                            {' · '}
                            {new Date(exp.createdAt).toLocaleString()}
                          </p>
                          <div className="flex flex-wrap gap-2 pt-1">
                            {Object.entries(exp.metrics).map(([k, v]) => (
                              <span
                                key={k}
                                className="font-mono text-[11px] bg-[#F8FAFF] border border-[#E8EDF5] rounded-lg px-2 py-0.5 text-[#344256] tabular-nums"
                              >
                                {k}: {String(v)}
                              </span>
                            ))}
                          </div>
                          {exp.methodologyNote && (
                            <p className="text-[11px] text-[#7B8798]">{exp.methodologyNote}</p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={deletingId === exp.id}
                        onClick={() => void handleDeleteExp(exp.id)}
                        className="p-2 rounded-lg text-[#9A5420] hover:bg-[#FEECEB] cursor-pointer shrink-0 self-start"
                        aria-label={`Delete experiment ${exp.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: Reproducibility Report */}
      {tab === 'reproducibility' && (
        <section className="synora-card p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#EEF2F8] pb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#344256] flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-[#48AFA0]" />
                Reproducibility Package
              </h2>
              <p className="text-xs text-[#627084] mt-0.5">
                Complete audit snapshot of dataset provenance, preprocessing, experiment settings, verified citations, and agent history.
              </p>
            </div>
            <button
              type="button"
              onClick={() => downloadReproducibilityReportMarkdown(detail)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#48AFA0] hover:bg-[#3A9A8B] text-white px-4 py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap self-start"
            >
              <Download className="w-3.5 h-3.5" />
              Download Reproducibility Report
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            <div className="rounded-xl bg-[#F8FAFF] border border-[#E8EDF5] p-4 space-y-1">
              <p className="font-semibold text-[#3A5BA0]">Dataset Provenance</p>
              <p className="text-[#344256]">{detail.dataset?.originalName ?? 'No dataset attached'}</p>
              <p className="text-[#627084] font-mono">
                Checksum: {experiments[0]?.datasetChecksum ?? 'Recorded upon run'}
              </p>
              <p className="text-[#7B8798]">
                {detail.dataset ? `${detail.dataset.rowCount} rows × ${detail.dataset.columnCount} cols` : '—'}
              </p>
            </div>
            <div className="rounded-xl bg-[#F4FBF8] border border-[#DDF5ED] p-4 space-y-1">
              <p className="font-semibold text-[#27766A]">Citation Integrity</p>
              <p className="text-[#344256] tabular-nums">{detail.papers.length} retrieved papers saved</p>
              <p className="text-[#627084] tabular-nums">{verifiedCitationsCount} verified via CrossRef/OpenAlex</p>
            </div>
            <div className="rounded-xl bg-[#F6F4FF] border border-[#E5DFFD] p-4 space-y-1">
              <p className="font-semibold text-[#5B4A9E]">Experiments &amp; Methodology</p>
              <p className="text-[#344256] tabular-nums">{experiments.length} experiments logged</p>
              <p className="text-[#627084]">
                {detail.methodology ? `Method: ${detail.methodology.recommendedMethod}` : 'No saved methodology yet'}
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-[#F8FAFF] border border-[#EEF2F8] p-4 space-y-2 text-xs">
            <p className="font-semibold text-[#344256]">Timestamps &amp; Run Metadata</p>
            <p className="text-[#627084]">Created: {new Date(project.createdAt).toLocaleString()}</p>
            <p className="text-[#627084]">Last Updated: {new Date(project.updatedAt).toLocaleString()}</p>
            <p className="text-[#627084]">Agent History Records: {(detail.agentHistory ?? []).length}</p>
            <p className="text-[#627084]">Revision Passes: {project.revisionCount}</p>
          </div>
        </section>
      )}
    </div>
  );
}

