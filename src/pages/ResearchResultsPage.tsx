import { ShieldCheck, Lightbulb, AlertTriangle, CheckCircle2, FileText, FlaskConical } from 'lucide-react';
import { InfoTip } from '../components/InfoTip';
import type { ProjectDetailResponse } from '../types';
import type { NavRoute } from './HomeDashboard';

interface ResearchResultsPageProps {
  detail: ProjectDetailResponse | null;
  onNavigate: (route: NavRoute) => void;
}

export function ResearchResultsPage({ detail, onNavigate }: ResearchResultsPageProps) {
  if (!detail) {
    return (
      <div className="synora-card p-10 text-center max-w-xl mx-auto mt-6">
        <ShieldCheck className="w-10 h-10 text-[#48AFA0] mx-auto mb-3" />
        <h1 className="font-display text-xl font-bold text-[#344256]">No results to show yet</h1>
        <p className="text-sm text-[#627084] mt-1.5">
          Run a research project to review main findings, hypothesis checks, limitations, and Critic Agent feedback.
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

  const hypOut = detail.agentRuns.find((r) => r.agentId === 'hypothesis')?.outputJson as {
    primaryHypothesis?: string;
    nullHypothesis?: string;
    alternativeHypothesis?: string;
    reasoning?: string;
  } | null;

  const expOut = detail.agentRuns.find((r) => r.agentId === 'experiment')?.outputJson as {
    summary?: string;
    findings?: string[];
    statisticalInterpretation?: string;
    hypothesisEvaluation?: string;
    caveats?: string[];
  } | null;

  const criticOut = detail.agentRuns.find((r) => r.agentId === 'critic')?.outputJson as {
    verdict?: string;
    overallAssessment?: string;
    methodologyCheck?: string;
    literatureAlignment?: string;
    limitations?: string[];
    possibleErrors?: string[];
    improvementSuggestions?: string[];
    triggeredRevision?: boolean;
  } | null;

  const litOut = detail.agentRuns.find((r) => r.agentId === 'literature')?.outputJson as {
    overview?: string;
    keyThemes?: string[];
    researchGaps?: string[];
  } | null;

  const hasResults = Boolean(hypOut || expOut || criticOut);

  if (!hasResults) {
    return (
      <div className="synora-card p-10 text-center max-w-xl mx-auto mt-6">
        <FlaskConical className="w-10 h-10 text-[#648DE5] mx-auto mb-3" />
        <h1 className="font-display text-xl font-bold text-[#344256]">Results are not ready yet</h1>
        <p className="text-sm text-[#627084] mt-1.5">
          Start the AI research team on &ldquo;{detail.project.title}&rdquo; so your agents can generate findings and review quality.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('experiments')}
          className="mt-5 rounded-xl bg-[#648DE5] hover:bg-[#4F78D3] text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
        >
          Go to Live Monitor
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#344256]">
            Research Results &amp; Review
          </h1>
          <p className="text-sm text-[#627084] mt-1">
            Evidence from <strong>{detail.project.title}</strong>, clearly separating statistical numbers from AI interpretation.
          </p>
        </div>
        {detail.report && (
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="inline-flex items-center gap-2 rounded-xl bg-[#648DE5] hover:bg-[#4F78D3] text-white px-4 py-2.5 text-xs font-semibold cursor-pointer whitespace-nowrap self-start"
          >
            <FileText className="w-4 h-4" />
            Open Final Report
          </button>
        )}
      </div>

      {/* Main Findings & Evidence Caution */}
      {expOut && (
        <section className="synora-card p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#344256]">
                Main Findings
              </h2>
              <p className="text-xs text-[#627084] mt-0.5">
                AI-generated plain-English interpretation grounded in your computed results.
              </p>
            </div>
            <span className="text-xs font-medium text-[#5B4A9E] shrink-0">AI Interpretation</span>
          </div>

          <p className="text-sm text-[#344256] leading-relaxed">{expOut.summary}</p>

          {expOut.findings && expOut.findings.length > 0 && (
            <ul className="space-y-2">
              {expOut.findings.map((f, i) => (
                <li key={i} className="flex items-start gap-2.5 text-sm text-[#344256] bg-[#F8FAFF] rounded-xl p-3 border border-[#EEF2F8]">
                  <CheckCircle2 className="w-4 h-4 text-[#48AFA0] shrink-0 mt-0.5" />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          )}

          <p className="text-xs text-[#7B8798] italic">
            Important: A statistically significant p-value suggests a pattern is unlikely by chance alone under the model assumptions — it does not prove a hypothesis is 100% true or causal.
          </p>
        </section>
      )}

      {/* Hypothesis Evaluation + Statistical Evidence */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {hypOut && (
          <section className="synora-card p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Lightbulb className="w-5 h-5 text-[#9A5420]" />
              <h2 className="font-display text-lg font-semibold text-[#344256]">
                Hypothesis Evaluation
              </h2>
            </div>
            {hypOut.primaryHypothesis && (
              <div className="rounded-xl bg-[#FFF0E3]/60 border border-[#F2D3B5] p-3.5 text-sm text-[#344256]">
                {hypOut.primaryHypothesis}
              </div>
            )}
            <div className="space-y-2 text-xs text-[#627084]">
              {hypOut.nullHypothesis && (
                <p>
                  <strong className="text-[#344256]">Null hypothesis (H₀):</strong> {hypOut.nullHypothesis}
                </p>
              )}
              {hypOut.alternativeHypothesis && (
                <p>
                  <strong className="text-[#344256]">Alternative (H₁):</strong> {hypOut.alternativeHypothesis}
                </p>
              )}
              {expOut?.hypothesisEvaluation && (
                <p className="pt-2 border-t border-[#EEF2F8] text-[#344256]">
                  <strong>Assessment:</strong> {expOut.hypothesisEvaluation}
                </p>
              )}
            </div>
          </section>
        )}

        <section className="synora-card p-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-[#344256] flex items-center">
              Statistical Evidence
              <InfoTip
                title="Measured Evidence"
                text="These exact figures were calculated mathematically from your uploaded spreadsheet."
              />
            </h2>
            <span className="text-xs font-medium text-[#27766A]">Computed Data</span>
          </div>
          {detail.stats?.regression ? (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-[#F4FBF8] border border-[#DDF5ED] p-3">
                  <p className="text-[11px] text-[#627084]">R² Fit</p>
                  <p className="font-mono text-lg font-bold text-[#27766A] tabular-nums">
                    {(detail.stats.regression.rSquared * 100).toFixed(1)}%
                  </p>
                </div>
                <div className="rounded-xl bg-[#F4FBF8] border border-[#DDF5ED] p-3">
                  <p className="text-[11px] text-[#627084]">Model p</p>
                  <p className="font-mono text-lg font-bold text-[#27766A] tabular-nums">
                    {detail.stats.regression.fPValue}
                  </p>
                </div>
                <div className="rounded-xl bg-[#F4FBF8] border border-[#DDF5ED] p-3">
                  <p className="text-[11px] text-[#627084]">Sample (n)</p>
                  <p className="font-mono text-lg font-bold text-[#27766A] tabular-nums">
                    {detail.stats.regression.n}
                  </p>
                </div>
              </div>
              <p className="text-xs text-[#344256] leading-relaxed">
                {detail.stats.regression.plainExplanation}
              </p>
            </div>
          ) : (
            <p className="text-xs text-[#627084]">
              No quantitative regression dataset was uploaded for this project. Findings rely on retrieved scientific papers ({detail.papers.length} papers).
            </p>
          )}
        </section>
      </div>

      {/* Literature Comparison */}
      {litOut && (
        <section className="synora-card p-6 space-y-3">
          <h2 className="font-display text-lg font-semibold text-[#344256]">
            Literature Comparison
          </h2>
          {litOut.overview && <p className="text-sm text-[#344256] leading-relaxed">{litOut.overview}</p>}
          {litOut.researchGaps && litOut.researchGaps.length > 0 && (
            <div className="pt-2">
              <p className="text-xs font-semibold text-[#5B4A9E] mb-1.5">Open Research Gaps Noted</p>
              <ul className="list-disc list-inside text-xs text-[#627084] space-y-1">
                {litOut.researchGaps.map((g, i) => (
                  <li key={i}>{g}</li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Critic Agent Quality Review */}
      {criticOut && (
        <section className="synora-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#648DE5]" />
              <h2 className="font-display text-lg font-semibold text-[#344256]">
                Critic Agent Review
              </h2>
            </div>
            {criticOut.triggeredRevision && (
              <span className="text-xs font-semibold text-[#9A5420] bg-[#FFF0E3] px-3 py-1 rounded-lg">
                Triggered 1 revision pass
              </span>
            )}
          </div>

          <p className="text-sm text-[#344256] leading-relaxed">{criticOut.overallAssessment}</p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl bg-[#F8FAFF] border border-[#EEF2F8] p-4 space-y-2">
              <p className="text-xs font-semibold text-[#344256]">Methodology &amp; Literature Check</p>
              <p className="text-xs text-[#627084] leading-relaxed">{criticOut.methodologyCheck}</p>
              <p className="text-xs text-[#627084] leading-relaxed pt-2 border-t border-[#EEF2F8]">
                {criticOut.literatureAlignment}
              </p>
            </div>
            <div className="rounded-xl bg-[#FFF8F2] border border-[#F2DEC9] p-4 space-y-2">
              <p className="text-xs font-semibold text-[#9A5420] flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                Limitations &amp; Possible Errors
              </p>
              <ul className="list-disc list-inside text-xs text-[#344256] space-y-1">
                {(criticOut.limitations ?? []).map((lim, i) => (
                  <li key={`lim-${i}`}>{lim}</li>
                ))}
                {(criticOut.possibleErrors ?? []).map((err, i) => (
                  <li key={`err-${i}`}>{err}</li>
                ))}
              </ul>
            </div>
          </div>

          {criticOut.improvementSuggestions && criticOut.improvementSuggestions.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-[#27766A] mb-2">Suggestions for Future Improvement</p>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {criticOut.improvementSuggestions.map((s, i) => (
                  <li key={i} className="text-xs text-[#344256] bg-[#F4FBF8] border border-[#DDF5ED] rounded-xl p-3">
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
