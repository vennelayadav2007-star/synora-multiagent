import { useEffect, useState } from 'react';
import {
  Compass,
  Sparkles,
  Save,
  Download,
  CheckCircle2,
  AlertCircle,
  Edit3,
  Eye,
  Plus,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api';
import { downloadTextFile } from '../lib/exportReport';
import { ResearchFieldSelect } from '../components/ResearchFieldSelect';
import type { ProjectDetailResponse, ResearchMethodology } from '../types';

interface MethodologyPageProps {
  detail: ProjectDetailResponse | null;
  onRefreshDetail: (id: string) => void;
}

function methodologyToMarkdown(m: ResearchMethodology): string {
  const lines: string[] = [
    `# Research Methodology — ${m.topic || m.researchQuestion}`,
    '',
    `- **Field:** ${m.field}`,
    `- **Research Question:** ${m.researchQuestion}`,
    `- **Problem Statement:** ${m.problemStatement || '—'}`,
    `- **Generated:** ${m.createdAt}`,
    `- **Last Updated:** ${m.updatedAt}`,
    '',
    '## Research Objectives',
    ...m.objectives.map((o, i) => `${i + 1}. ${o}`),
    '',
    '## Hypotheses',
    ...m.hypotheses.map((h) => `- **${h.type}:** ${h.statement} *(Test: ${h.testApproach})*`),
    '',
    '## Recommended Research Method',
    `**${m.recommendedMethod}**`,
    '',
    m.methodJustification,
    '',
    '## Experimental Design',
    `- **Design Type:** ${m.experimentalDesign.designType}`,
    `- **Independent Variables:** ${m.experimentalDesign.independentVariables.join(', ')}`,
    `- **Dependent Variables:** ${m.experimentalDesign.dependentVariables.join(', ')}`,
    `- **Control Variables:** ${m.experimentalDesign.controlVariables.join(', ')}`,
    `- **Sampling Strategy:** ${m.experimentalDesign.samplingStrategy}`,
    `- **Sample Size Guidance:** ${m.experimentalDesign.sampleSizeGuidance}`,
    '',
    '## Data Sources & Collection',
    ...m.dataSourcesAndCollection.map((d) => `- ${d}`),
    '',
    '## Statistical Techniques',
    ...m.statisticalTechniques.map(
      (s) => `- **${s.technique}:** ${s.purpose} — *Why suitable:* ${s.whySuitable}`
    ),
    '',
    '## Step-by-Step Research Workflow',
    ...m.workflowSteps.map(
      (w) => `${w.step}. **${w.title}** — ${w.description} *(Output: ${w.expectedOutput})*`
    ),
    '',
    '## Validity & Reliability',
    ...m.validityAndReliability.map((v) => `- ${v}`),
    '',
    '## Ethics & Limitations',
    ...m.ethicsAndLimitations.map((e) => `- ${e}`),
  ];
  return lines.join('\n');
}

export function MethodologyPage({ detail, onRefreshDetail }: MethodologyPageProps) {
  const [topic, setTopic] = useState(detail?.project.title ?? '');
  const [problemStatement, setProblemStatement] = useState(detail?.project.description ?? '');
  const [researchQuestion, setResearchQuestion] = useState(detail?.project.question ?? '');
  const [field, setField] = useState(detail?.project.field ?? 'Biology & Life Sciences');

  const [methodology, setMethodology] = useState<ResearchMethodology | null>(detail?.methodology ?? null);
  const [savedList, setSavedList] = useState<ResearchMethodology[]>([]);
  const [mode, setMode] = useState<'view' | 'edit'>('view');
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setTopic(detail?.project.title ?? '');
    setProblemStatement(detail?.project.description ?? '');
    setResearchQuestion(detail?.project.question ?? '');
    if (detail?.project.field) setField(detail.project.field);
    setMethodology(detail?.methodology ?? null);
    setMode('view');
  }, [detail?.project.id, detail?.methodology?.updatedAt]);

  useEffect(() => {
    void api
      .listMethodologies()
      .then((list) => setSavedList(list))
      .catch(() => {});
  }, [methodology?.updatedAt]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!researchQuestion.trim()) {
      setError('Please enter a research question before generating a methodology.');
      return;
    }
    setError(null);
    setNotice(null);
    setGenerating(true);
    try {
      const result = await api.generateMethodology({
        projectId: detail?.project.id ?? null,
        topic: topic.trim() || researchQuestion.trim(),
        problemStatement: problemStatement.trim(),
        researchQuestion: researchQuestion.trim(),
        field: field.trim() || 'General Science',
      });
      setMethodology(result);
      setMode('view');
      setNotice('Research methodology generated and saved.');
      if (detail?.project.id) onRefreshDetail(detail.project.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate methodology.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async () => {
    if (!methodology || !detail?.project.id) {
      setNotice('Select or attach a project to save edits to its workspace record.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await api.saveMethodology(detail.project.id, methodology);
      setMethodology(updated);
      setMode('view');
      setNotice('Methodology edits saved.');
      onRefreshDetail(detail.project.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save methodology edits.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownload = () => {
    if (!methodology) return;
    const slug = (methodology.topic || 'synora_methodology')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .slice(0, 42);
    downloadTextFile(`${slug || 'synora_methodology'}.md`, methodologyToMarkdown(methodology));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#344256]">
            Research Methodology Generator
          </h1>
          <p className="text-sm text-[#627084] mt-1">
            Generate structured objectives, hypotheses, experimental designs, statistical plans, and editable workflows.
          </p>
        </div>

        {methodology && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-xl bg-[#EEF2F9]">
              <button
                type="button"
                onClick={() => setMode('view')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  mode === 'view' ? 'bg-white text-[#344256] shadow-sm' : 'text-[#627084]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                View
              </button>
              <button
                type="button"
                onClick={() => setMode('edit')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  mode === 'edit' ? 'bg-white text-[#344256] shadow-sm' : 'text-[#627084]'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                Customize
              </button>
            </div>

            {mode === 'edit' && detail?.project.id && (
              <button
                type="button"
                onClick={() => void handleSave()}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#48AFA0] hover:bg-[#3A9A8B] text-white px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            )}

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E8F0FF] hover:bg-[#D8E5FE] text-[#3A5BA0] px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export Markdown
            </button>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl bg-[#FEECEB] border border-[#F5C2BE] p-3.5 text-xs text-[#B42318] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl bg-[#DDF5ED] border border-[#B5E5D5] p-3.5 text-xs text-[#27766A] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {notice}
        </div>
      )}

      {/* Input Form */}
      <form onSubmit={(e) => void handleGenerate(e)} className="synora-card p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#344256] mb-1.5">
              Research Topic / Title
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Effects of light duration on indoor basil growth"
              className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#344256] focus:outline-none focus:border-[#648DE5] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#344256] mb-1.5">
              Scientific Field
            </label>
            <ResearchFieldSelect
              value={field}
              onChange={setField}
              placeholder="Search all fields or type your own..."
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#344256] mb-1.5">
            Primary Research Question *
          </label>
          <input
            type="text"
            required
            value={researchQuestion}
            onChange={(e) => setResearchQuestion(e.target.value)}
            placeholder="e.g., How does daily photoperiod duration affect chlorophyll content and biomass?"
            className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#344256] focus:outline-none focus:border-[#648DE5] focus:bg-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#344256] mb-1.5">
            Problem Statement / Context
          </label>
          <textarea
            rows={2}
            value={problemStatement}
            onChange={(e) => setProblemStatement(e.target.value)}
            placeholder="Briefly describe the research gap or practical problem you want to address..."
            className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#344256] focus:outline-none focus:border-[#648DE5] focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-xs text-[#7B8798]">
            {detail?.project
              ? `Linked to active project: ${detail.project.title}`
              : 'Standalone mode — create a project to save custom edits permanently.'}
          </p>
          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#648DE5] to-[#8774DE] hover:from-[#547DD6] hover:to-[#7864D2] text-white px-5 py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            <Sparkles className="w-4 h-4" />
            {generating ? 'Designing Methodology...' : methodology ? 'Regenerate Methodology' : 'Generate Methodology'}
          </button>
        </div>
      </form>

      {/* Methodology Content */}
      {!methodology ? (
        <div className="synora-card p-10 text-center space-y-2">
          <Compass className="w-10 h-10 text-[#648DE5] mx-auto" />
          <h2 className="font-display text-lg font-semibold text-[#344256]">
            No methodology generated yet
          </h2>
          <p className="text-sm text-[#627084] max-w-md mx-auto">
            Enter your research question above to generate a complete, customizable research design and statistical workflow.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {/* Recommended Method & Justification */}
          <section className="synora-card p-6 space-y-3">
            <p className="text-xs font-semibold text-[#5B4A9E]">Recommended Research Method</p>
            {mode === 'edit' ? (
              <div className="space-y-2.5">
                <input
                  type="text"
                  value={methodology.recommendedMethod}
                  onChange={(e) => setMethodology({ ...methodology, recommendedMethod: e.target.value })}
                  className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] px-3 py-2 font-display text-lg font-bold text-[#344256]"
                />
                <textarea
                  rows={3}
                  value={methodology.methodJustification}
                  onChange={(e) => setMethodology({ ...methodology, methodJustification: e.target.value })}
                  className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] p-3 text-sm text-[#344256]"
                />
              </div>
            ) : (
              <>
                <h2 className="font-display text-xl font-bold text-[#344256]">
                  {methodology.recommendedMethod}
                </h2>
                <p className="text-sm text-[#425269] leading-relaxed">
                  {methodology.methodJustification}
                </p>
              </>
            )}
          </section>

          {/* Objectives & Hypotheses */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="synora-card p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display text-base font-semibold text-[#344256]">
                  Research Objectives
                </h3>
                {mode === 'edit' && (
                  <button
                    type="button"
                    onClick={() =>
                      setMethodology({ ...methodology, objectives: [...methodology.objectives, 'New objective'] })
                    }
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#648DE5] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add
                  </button>
                )}
              </div>
              <ul className="space-y-2.5">
                {methodology.objectives.map((obj, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-[#344256]">
                    <span className="font-mono text-xs font-bold text-[#648DE5] mt-0.5 tabular-nums">
                      {idx + 1}.
                    </span>
                    {mode === 'edit' ? (
                      <div className="flex-1 flex gap-2">
                        <input
                          type="text"
                          value={obj}
                          onChange={(e) => {
                            const next = [...methodology.objectives];
                            next[idx] = e.target.value;
                            setMethodology({ ...methodology, objectives: next });
                          }}
                          className="flex-1 rounded-lg border border-[#E8EDF5] bg-[#F8FAFF] px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setMethodology({
                              ...methodology,
                              objectives: methodology.objectives.filter((_, i) => i !== idx),
                            })
                          }
                          className="text-[#9A5420] cursor-pointer"
                          aria-label="Remove objective"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ) : (
                      <span className="leading-relaxed">{obj}</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>

            <section className="synora-card p-6 space-y-3">
              <h3 className="font-display text-base font-semibold text-[#344256]">
                Suggested Hypotheses
              </h3>
              <div className="space-y-3">
                {methodology.hypotheses.map((h, idx) => (
                  <div key={idx} className="rounded-xl bg-[#F8FAFF] border border-[#E8EDF5] p-3.5 space-y-1">
                    {mode === 'edit' ? (
                      <div className="space-y-1.5">
                        <input
                          type="text"
                          value={h.type}
                          onChange={(e) => {
                            const next = [...methodology.hypotheses];
                            next[idx] = { ...h, type: e.target.value };
                            setMethodology({ ...methodology, hypotheses: next });
                          }}
                          className="w-full rounded-lg border border-[#E8EDF5] bg-white px-2.5 py-1 text-xs font-semibold"
                        />
                        <textarea
                          rows={2}
                          value={h.statement}
                          onChange={(e) => {
                            const next = [...methodology.hypotheses];
                            next[idx] = { ...h, statement: e.target.value };
                            setMethodology({ ...methodology, hypotheses: next });
                          }}
                          className="w-full rounded-lg border border-[#E8EDF5] bg-white px-2.5 py-1 text-xs"
                        />
                        <input
                          type="text"
                          value={h.testApproach}
                          onChange={(e) => {
                            const next = [...methodology.hypotheses];
                            next[idx] = { ...h, testApproach: e.target.value };
                            setMethodology({ ...methodology, hypotheses: next });
                          }}
                          className="w-full rounded-lg border border-[#E8EDF5] bg-white px-2.5 py-1 text-xs text-[#627084]"
                        />
                      </div>
                    ) : (
                      <>
                        <p className="text-xs font-semibold text-[#5B4A9E]">{h.type}</p>
                        <p className="text-sm text-[#344256] leading-relaxed">{h.statement}</p>
                        <p className="text-xs text-[#627084]">Test approach: {h.testApproach}</p>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Experimental Design */}
          <section className="synora-card p-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-[#344256]">
              Experimental Design
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
              <div className="rounded-xl bg-[#F8FAFF] border border-[#EEF2F8] p-3.5">
                <p className="font-semibold text-[#3A5BA0] mb-1">Design Type</p>
                <p className="text-[#344256]">{methodology.experimentalDesign.designType}</p>
              </div>
              <div className="rounded-xl bg-[#F8FAFF] border border-[#EEF2F8] p-3.5">
                <p className="font-semibold text-[#3A5BA0] mb-1">Independent Variables</p>
                <p className="text-[#344256]">
                  {methodology.experimentalDesign.independentVariables.join(', ') || '—'}
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAFF] border border-[#EEF2F8] p-3.5">
                <p className="font-semibold text-[#3A5BA0] mb-1">Dependent Variables</p>
                <p className="text-[#344256]">
                  {methodology.experimentalDesign.dependentVariables.join(', ') || '—'}
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAFF] border border-[#EEF2F8] p-3.5">
                <p className="font-semibold text-[#3A5BA0] mb-1">Control Variables</p>
                <p className="text-[#344256]">
                  {methodology.experimentalDesign.controlVariables.join(', ') || '—'}
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAFF] border border-[#EEF2F8] p-3.5">
                <p className="font-semibold text-[#3A5BA0] mb-1">Sampling Strategy</p>
                <p className="text-[#344256]">{methodology.experimentalDesign.samplingStrategy}</p>
              </div>
              <div className="rounded-xl bg-[#F8FAFF] border border-[#EEF2F8] p-3.5">
                <p className="font-semibold text-[#3A5BA0] mb-1">Sample Size Guidance</p>
                <p className="text-[#344256]">{methodology.experimentalDesign.sampleSizeGuidance}</p>
              </div>
            </div>
          </section>

          {/* Statistical Techniques & Data Collection */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="synora-card p-6 space-y-3">
              <h3 className="font-display text-base font-semibold text-[#344256]">
                Statistical Techniques
              </h3>
              <div className="space-y-2.5">
                {methodology.statisticalTechniques.map((st, idx) => (
                  <div key={idx} className="rounded-xl bg-[#F4FBF8] border border-[#DDF5ED] p-3.5 text-xs space-y-1">
                    <p className="font-semibold text-[#27766A]">{st.technique}</p>
                    <p className="text-[#344256]">{st.purpose}</p>
                    <p className="text-[#627084]">Why suitable: {st.whySuitable}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="synora-card p-6 space-y-3">
              <h3 className="font-display text-base font-semibold text-[#344256]">
                Data Sources &amp; Collection Methods
              </h3>
              <ul className="space-y-2 text-sm text-[#344256]">
                {methodology.dataSourcesAndCollection.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#48AFA0] shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>

          {/* Step-by-Step Workflow */}
          <section className="synora-card p-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-[#344256]">
              Step-by-Step Research Workflow
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {methodology.workflowSteps.map((step) => (
                <div key={step.step} className="rounded-xl border border-[#E8EDF5] bg-white p-4 flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#E8F0FF] text-[#3A5BA0] font-mono text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                    {step.step}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-[#344256]">{step.title}</p>
                    <p className="text-xs text-[#425269] leading-relaxed">{step.description}</p>
                    <p className="text-[11px] text-[#7B8798]">Expected output: {step.expectedOutput}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Validity & Ethics */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="synora-card p-6 space-y-2.5">
              <h3 className="font-display text-base font-semibold text-[#344256]">
                Validity &amp; Reliability
              </h3>
              <ul className="space-y-2 text-xs text-[#344256]">
                {methodology.validityAndReliability.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#648DE5] shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </section>
            <section className="synora-card p-6 space-y-2.5">
              <h3 className="font-display text-base font-semibold text-[#344256]">
                Ethics &amp; Limitations
              </h3>
              <ul className="space-y-2 text-xs text-[#344256]">
                {methodology.ethicsAndLimitations.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <AlertCircle className="w-3.5 h-3.5 text-[#9A5420] shrink-0 mt-0.5" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}

      {/* Saved Methodologies History */}
      {savedList.length > 0 && (
        <section className="synora-card p-5 space-y-3">
          <h3 className="text-xs font-semibold text-[#7B8798]">
            Saved Methodologies ({savedList.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {savedList.slice(0, 6).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setMethodology(item);
                  setMode('view');
                }}
                className="text-left p-3.5 rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] hover:bg-white hover:border-[#648DE5] transition-colors cursor-pointer"
              >
                <p className="text-xs font-semibold text-[#344256] truncate">{item.topic}</p>
                <p className="text-[11px] text-[#627084] truncate mt-0.5">{item.recommendedMethod}</p>
                <p className="text-[10px] text-[#7B8798] mt-1">
                  {new Date(item.updatedAt).toLocaleDateString()}
                </p>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
