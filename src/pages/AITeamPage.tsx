import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Play, CheckCircle2, AlertCircle, Eye, RotateCcw, ArrowRight, History } from 'lucide-react';
import { WorkflowCanvas } from '../components/WorkflowCanvas';
import { AgentIcon, getAgentStatusDisplay } from '../components/AgentIcon';
import { api } from '../lib/api';
import { AGENT_ROSTER, type AgentId, type ProjectDetailResponse } from '../types';
import type { NavRoute } from './HomeDashboard';

interface AITeamPageProps {
  detail: ProjectDetailResponse | null;
  onStartRun: () => void;
  onRefreshDetail?: (id: string) => void;
  onNavigate: (route: NavRoute) => void;
  startingRun: boolean;
}

const AGENT_HANDOFFS: Record<AgentId, { from: string; to: string }> = {
  lead: { from: 'Researcher prompt', to: 'Literature & Data Agents' },
  literature: { from: 'Research Lead', to: 'Hypothesis Agent' },
  data: { from: 'Research Lead', to: 'Hypothesis & Experiment Agents' },
  hypothesis: { from: 'Literature & Data', to: 'Experiment Agent' },
  experiment: { from: 'Hypothesis & Data', to: 'Critic Agent' },
  critic: { from: 'Experiment Agent', to: 'Report Agent (or Revision Pass)' },
  report: { from: 'Critic & All Agents', to: 'Final Report & IEEE Export' },
};

function renderReadableOutput(output: Record<string, unknown>): { label: string; value: string }[] {
  const entries: { label: string; value: string }[] = [];
  for (const [k, v] of Object.entries(output)) {
    const label = k
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, (s) => s.toUpperCase());
    if (v === null || v === undefined) continue;
    if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
      entries.push({ label, value: String(v) });
    } else if (Array.isArray(v)) {
      const formatted = v
        .map((item) => {
          if (typeof item === 'string') return `• ${item}`;
          if (typeof item === 'object' && item !== null) {
            return `• ${Object.values(item as Record<string, unknown>).join(' — ')}`;
          }
          return `• ${String(item)}`;
        })
        .join('\n');
      if (formatted) entries.push({ label, value: formatted });
    }
  }
  return entries;
}

export function AITeamPage({
  detail,
  onStartRun,
  onRefreshDetail,
  onNavigate,
  startingRun,
}: AITeamPageProps) {
  const [selectedAgentId, setSelectedAgentId] = useState<AgentId | null>(null);
  const [retryingId, setRetryingId] = useState<AgentId | null>(null);
  const [retryError, setRetryError] = useState<string | null>(null);

  const agentRuns = detail?.agentRuns ?? [];
  const agentHistory = detail?.agentHistory ?? [];
  const runMap = new Map(agentRuns.map((r) => [r.agentId, r]));
  const selectedMeta = AGENT_ROSTER.find((a) => a.id === selectedAgentId) ?? null;
  const selectedRun = selectedAgentId ? runMap.get(selectedAgentId) : null;

  const isRunning = detail?.project.status === 'running';

  const completedCount = agentRuns.filter((r) => r.status === 'completed').length;
  const workingCount = agentRuns.filter((r) => r.status === 'working').length;
  const reviewCount = agentRuns.filter((r) => r.status === 'needs_review').length;
  const failedCount = agentRuns.filter((r) => r.status === 'failed').length;
  const durations = agentHistory.map((h) => h.durationMs).filter((d): d is number => typeof d === 'number');
  const avgDurationMs = durations.length > 0 ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : null;

  const handleRetry = async (agentId: AgentId) => {
    if (!detail) return;
    setRetryError(null);
    setRetryingId(agentId);
    try {
      await api.retryAgent(detail.project.id, agentId);
      if (onRefreshDetail) onRefreshDetail(detail.project.id);
    } catch (err) {
      setRetryError(err instanceof Error ? err.message : 'Unable to retry agent.');
    } finally {
      setRetryingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#344256]">
            AI Research Team
          </h1>
          <p className="text-sm text-[#627084] mt-1">
            {detail
              ? `Monitoring workflow & handoffs for "${detail.project.title}". Click any agent to inspect outputs or retry.`
              : 'Meet the seven specialized AI agents that coordinate every SYNORA research project.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {detail ? (
            <>
              <button
                type="button"
                onClick={onStartRun}
                disabled={isRunning || startingRun}
                className="inline-flex items-center gap-2 rounded-xl bg-[#648DE5] hover:bg-[#4F78D3] text-white px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                {isRunning
                  ? 'Team is Working...'
                  : detail.project.status === 'completed'
                  ? 'Run Team Again'
                  : 'Start Research'}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('experiments')}
                className="rounded-xl bg-[#F1F5FC] hover:bg-[#E8F0FF] text-[#344256] px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                Live Monitor
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('new')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#648DE5] hover:bg-[#4F78D3] text-white px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Start New Research
            </button>
          )}
        </div>
      </div>

      {/* Team Metrics Strip */}
      {detail && (
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Completed', value: completedCount, tone: 'text-[#27766A]' },
            { label: 'Working', value: workingCount, tone: 'text-[#3A5BA0]' },
            { label: 'Needs Review', value: reviewCount, tone: 'text-[#9A5420]' },
            { label: 'Failed', value: failedCount, tone: 'text-[#B42318]' },
            { label: 'History Runs', value: agentHistory.length, tone: 'text-[#5B4A9E]' },
            { label: 'Avg Duration', value: avgDurationMs !== null ? `${(avgDurationMs / 1000).toFixed(1)}s` : '—', tone: 'text-[#344256]' },
          ].map((m) => (
            <div key={m.label} className="synora-card p-4">
              <p className="text-[11px] text-[#627084]">{m.label}</p>
              <p className={`mt-1 font-display text-2xl font-bold tabular-nums ${m.tone}`}>{m.value}</p>
            </div>
          ))}
        </section>
      )}

      {retryError && (
        <div className="rounded-xl bg-[#FEECEB] border border-[#F5C2BE] p-3.5 text-xs text-[#B42318] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {retryError}
        </div>
      )}

      {/* Interactive React Flow Workflow */}
      <section className="synora-card p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-semibold text-[#344256]">
              Interactive Agent Collaboration Flow
            </h2>
            <p className="text-xs text-[#627084]">
              Drag to pan, scroll to zoom, or click an agent node to read its real findings.
            </p>
          </div>
          {detail && detail.project.revisionCount > 0 && (
            <span className="text-xs font-semibold text-[#9A5420] bg-[#FFF0E3] px-3 py-1 rounded-lg">
              Critic Agent triggered {detail.project.revisionCount} revision pass
            </span>
          )}
        </div>
        <WorkflowCanvas
          agentRuns={agentRuns}
          projectQuestion={detail?.project.question}
          revisionCount={detail?.project.revisionCount ?? 0}
          reportReady={Boolean(detail?.report)}
          onSelectAgent={(id) => setSelectedAgentId(id)}
        />
      </section>

      {/* Seven Agent Cards Grid */}
      <section>
        <h2 className="font-display text-lg font-semibold text-[#344256] mb-3">
          Meet Your Seven Agents
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {AGENT_ROSTER.map((agent, idx) => {
            const run = runMap.get(agent.id);
            const status = run?.status ?? 'waiting';
            const st = getAgentStatusDisplay(status);
            const StatusIcon = st.icon;
            const handoff = AGENT_HANDOFFS[agent.id];
            return (
              <motion.div
                key={agent.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.04 }}
                className={`synora-card synora-card-hover p-5 flex flex-col justify-between gap-4 ${
                  status === 'working' ? 'ring-2 ring-[#648DE5]' : ''
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
                        status === 'waiting' ? 'synora-breathe' : ''
                      }`}
                      style={{ backgroundColor: agent.accentBg, color: agent.accentText }}
                    >
                      <AgentIcon agentId={agent.id} className="w-5 h-5" />
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${st.colorClass}`}
                    >
                      <StatusIcon className={`w-3.5 h-3.5 ${status === 'working' ? 'animate-spin' : ''}`} />
                      {st.label}
                    </span>
                  </div>

                  <h3 className="font-display text-base font-semibold text-[#344256] mt-3.5">
                    {agent.name}
                  </h3>
                  <p className="text-xs text-[#7B8798]">{agent.role}</p>
                  <p className="text-sm text-[#344256] mt-2 leading-relaxed">
                    {agent.shortDescription}
                  </p>

                  <p className="mt-2.5 text-[11px] text-[#627084] flex items-center gap-1 flex-wrap">
                    <span className="font-medium">{handoff.from}</span>
                    <ArrowRight className="w-3 h-3 text-[#7B8798] shrink-0" />
                    <span className="font-medium text-[#3A5BA0]">{handoff.to}</span>
                  </p>

                  {run?.summary && (
                    <p className="mt-3 text-xs text-[#627084] bg-[#F8FAFF] border border-[#E8EDF5] rounded-xl p-2.5 line-clamp-3">
                      {run.summary}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-[#EEF2F8] flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#7B8798]">
                    {run?.attempt ? `Run #${run.attempt}` : 'Ready'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {detail && status !== 'working' && (
                      <button
                        type="button"
                        disabled={retryingId === agent.id || isRunning}
                        onClick={() => void handleRetry(agent.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#5B4A9E] hover:bg-[#EEE9FF] px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className={`w-3.5 h-3.5 ${retryingId === agent.id ? 'animate-spin' : ''}`} />
                        Retry
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedAgentId(agent.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#648DE5] hover:bg-[#E8F0FF] px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Details
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Execution History Log */}
      {detail && (
        <section className="synora-card p-6 space-y-3">
          <h2 className="font-display text-base font-semibold text-[#344256] flex items-center gap-2">
            <History className="w-4 h-4 text-[#648DE5]" />
            Agent Execution History ({agentHistory.length})
          </h2>
          {agentHistory.length === 0 ? (
            <p className="text-xs text-[#7B8798] py-6 text-center">
              Execution attempts and durations will be logged here as agents run or are retried.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-[#E8EDF5]">
              <table className="w-full text-xs">
                <thead className="bg-[#F8FAFF] border-b border-[#E8EDF5]">
                  <tr>
                    <th className="px-3.5 py-2.5 text-left font-semibold text-[#344256]">Agent</th>
                    <th className="px-3 py-2.5 text-left font-semibold text-[#344256]">Status</th>
                    <th className="px-3 py-2.5 text-right font-semibold text-[#344256]">Attempt</th>
                    <th className="px-3 py-2.5 text-right font-semibold text-[#344256]">Duration</th>
                    <th className="px-3 py-2.5 text-left font-semibold text-[#344256]">Provider</th>
                    <th className="px-3 py-2.5 text-left font-semibold text-[#344256]">Summary / Error</th>
                    <th className="px-3 py-2.5 text-left font-semibold text-[#344256]">Completed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F8]">
                  {agentHistory.map((h) => {
                    const st = getAgentStatusDisplay(h.status);
                    return (
                      <tr key={h.id} className="hover:bg-[#F8FAFF]">
                        <td className="px-3.5 py-2.5 font-medium text-[#344256] capitalize">{h.agentId}</td>
                        <td className={`px-3 py-2.5 font-semibold ${st.colorClass}`}>{st.label}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#627084]">#{h.attempt}</td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-[#627084]">
                          {h.durationMs !== null ? `${(h.durationMs / 1000).toFixed(2)}s` : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-[#627084]">{h.providerUsed || '—'}</td>
                        <td className="px-3 py-2.5 text-[#344256] max-w-xs truncate">
                          {h.errorMessage || h.summary}
                        </td>
                        <td className="px-3 py-2.5 text-[#7B8798] whitespace-nowrap">
                          {new Date(h.completedAt).toLocaleTimeString()}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Slide-over Agent Details Drawer */}
      <AnimatePresence>
        {selectedMeta && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedAgentId(null)}
              className="fixed inset-0 bg-[#344256]/25 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl border-l border-[#E8EDF5] flex flex-col"
            >
              <div className="p-6 border-b border-[#EEF2F8] flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: selectedMeta.accentBg, color: selectedMeta.accentText }}
                  >
                    <AgentIcon agentId={selectedMeta.id} className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#344256]">
                      {selectedMeta.name}
                    </h3>
                    <p className="text-xs text-[#627084]">{selectedMeta.role}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedAgentId(null)}
                  className="p-2 rounded-lg text-[#627084] hover:bg-[#F3F6FD] cursor-pointer"
                  aria-label="Close agent details"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                <div>
                  <h4 className="text-xs font-semibold text-[#7B8798] mb-2">What this agent does</h4>
                  <p className="text-sm text-[#344256] leading-relaxed">{selectedMeta.shortDescription}</p>
                  <ul className="mt-3 space-y-2">
                    {selectedMeta.responsibilities.map((r) => (
                      <li key={r} className="flex items-start gap-2 text-xs text-[#344256]">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#48AFA0] shrink-0 mt-0.5" />
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {detail && (
                  <button
                    type="button"
                    disabled={retryingId === selectedMeta.id || isRunning}
                    onClick={() => void handleRetry(selectedMeta.id)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#EEE9FF] hover:bg-[#DFD6FC] text-[#5B4A9E] px-4 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className={`w-3.5 h-3.5 ${retryingId === selectedMeta.id ? 'animate-spin' : ''}`} />
                    {retryingId === selectedMeta.id ? 'Retrying Agent...' : 'Retry This Agent'}
                  </button>
                )}

                {selectedRun ? (
                  <div className="space-y-4 pt-4 border-t border-[#EEF2F8]">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#344256]">Latest Output</span>
                      <span className="text-[#7B8798]">
                        {selectedRun.providerUsed !== 'pending' ? selectedRun.providerUsed : 'Waiting to run'}
                      </span>
                    </div>

                    {selectedRun.errorMessage && (
                      <div className="rounded-xl bg-[#FEECEB] border border-[#F5C2BE] p-3 text-xs text-[#B42318] flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                        <span>{selectedRun.errorMessage}</span>
                      </div>
                    )}

                    {selectedRun.summary ? (
                      <div className="rounded-xl bg-[#F8FAFF] border border-[#E8EDF5] p-3.5 text-sm text-[#344256] leading-relaxed">
                        {selectedRun.summary}
                      </div>
                    ) : (
                      <p className="text-xs text-[#7B8798]">
                        This agent has not produced results yet. Start the research workflow to see its findings here.
                      </p>
                    )}

                    {selectedRun.outputJson && (
                      <div className="space-y-3">
                        {renderReadableOutput(selectedRun.outputJson).map((item) => (
                          <div key={item.label} className="space-y-1">
                            <p className="text-xs font-semibold text-[#648DE5]">{item.label}</p>
                            <p className="text-xs text-[#344256] whitespace-pre-line leading-relaxed bg-[#F8FAFF] rounded-xl p-3 border border-[#EEF2F8]">
                              {item.value}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#F8FAFF] border border-[#E8EDF5] p-4 text-xs text-[#627084]">
                    Select or create a research project to see this agent&apos;s live status and output.
                  </div>
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

