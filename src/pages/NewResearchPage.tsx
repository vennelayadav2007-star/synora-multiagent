import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  UploadCloud,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Play,
  BookOpen,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { api } from '../lib/api';
import { AGENT_ROSTER, type DatasetMetadata, type ResearchProject } from '../types';
import { AgentIcon } from '../components/AgentIcon';
import { ResearchFieldSelect } from '../components/ResearchFieldSelect';

const STEPS = [
  { id: 1, label: 'Research Details' },
  { id: 2, label: 'Upload Your Data' },
  { id: 3, label: 'Review Your Research' },
  { id: 4, label: 'Start Research' },
];

interface NewResearchPageProps {
  defaultField: string;
  onProjectStarted: (project: ResearchProject) => void;
}

export function NewResearchPage({ defaultField, onProjectStarted }: NewResearchPageProps) {
  const [step, setStep] = useState(1);
  const [title, setTitle] = useState('');
  const [question, setQuestion] = useState('');
  const [description, setDescription] = useState('');
  const [field, setField] = useState(defaultField || 'Biology & Life Sciences');
  const [objectives, setObjectives] = useState('');
  const [workflowMode, setWorkflowMode] = useState<'full' | 'literature_only'>('full');
  const [dataset, setDataset] = useState<DatasetMetadata | null>(null);

  const [uploading, setUploading] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    setError(null);
    const lower = file.name.toLowerCase();
    if (!lower.endsWith('.csv') && !lower.endsWith('.xlsx') && !lower.endsWith('.xls')) {
      setError('Please select a CSV (.csv) or Excel (.xlsx, .xls) file.');
      return;
    }
    setUploading(true);
    try {
      const ds = await api.uploadDataset(file);
      setDataset(ds);
      setWorkflowMode('full');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that file. Please check the format.');
    } finally {
      setUploading(false);
    }
  };

  const handleUseSample = async () => {
    setError(null);
    setUploading(true);
    try {
      const ds = await api.loadSampleDataset();
      setDataset(ds);
      setWorkflowMode('full');
      if (!title.trim()) setTitle('Sunlight Exposure and Plant Growth Study');
      if (!question.trim()) setQuestion('Does daily sunlight affect plant growth height and leaf count?');
      if (!objectives.trim())
        setObjectives('Measure how sunlight hours, moisture, and fertilizer relate to plant height using correlation and OLS regression.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the sample dataset.');
    } finally {
      setUploading(false);
    }
  };

  const goNext = () => {
    setError(null);
    if (step === 1) {
      if (!title.trim()) {
        setError('Please enter a short title for your research project.');
        return;
      }
      if (!question.trim()) {
        setError('Please write your research question (for example: "Does sunlight affect plant growth?").');
        return;
      }
    }
    if (step === 2 && workflowMode === 'full' && !dataset) {
      setError('Upload a CSV or Excel dataset, try the optional sample dataset, or switch to Literature-Only Research.');
      return;
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const handleStartResearch = async () => {
    setError(null);
    setStarting(true);
    try {
      const project = await api.createProject({
        title: title.trim(),
        question: question.trim(),
        description: description.trim(),
        field: field.trim() || 'General Science',
        objectives: objectives.trim(),
        workflowMode: dataset ? 'full' : 'literature_only',
        datasetId: dataset?.id ?? null,
      });
      // Kick off the real 7-agent workflow
      try {
        await api.startResearch(project.id);
      } catch (runErr) {
        // Still navigate to the project so the user sees the clear message and can retry
        setError(runErr instanceof Error ? runErr.message : 'Could not start AI workflow.');
        onProjectStarted(project);
        return;
      }
      onProjectStarted(project);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create your project.');
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#344256]">
          New Research Project
        </h1>
        <p className="text-sm text-[#627084] mt-1">
          Follow four simple steps. Your seven AI research agents will take it from there.
        </p>
      </div>

      {/* Step Progress Stepper */}
      <div className="synora-card p-4 sm:p-5">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {STEPS.map((s) => {
            const active = step === s.id;
            const done = step > s.id;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => s.id < step && setStep(s.id)}
                className={`flex items-center gap-2.5 text-left p-2 rounded-xl transition-colors ${
                  s.id < step ? 'cursor-pointer hover:bg-[#F8FAFF]' : 'cursor-default'
                }`}
              >
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition-colors ${
                    done
                      ? 'bg-[#DDF5ED] text-[#27766A]'
                      : active
                      ? 'bg-[#648DE5] text-white'
                      : 'bg-[#F1F5FC] text-[#7B8798]'
                  }`}
                >
                  {done ? <CheckCircle2 className="w-4 h-4" /> : s.id}
                </span>
                <div className="min-w-0">
                  <p className="text-[11px] text-[#7B8798]">Step {s.id}</p>
                  <p
                    className={`text-xs font-semibold truncate ${
                      active ? 'text-[#344256]' : done ? 'text-[#27766A]' : 'text-[#627084]'
                    }`}
                  >
                    {s.label}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-[#FEECEB] border border-[#F5C2BE] p-3.5 flex items-start gap-2.5 text-sm text-[#B42318]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Step Body */}
      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          className="synora-card p-6 sm:p-8"
        >
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#344256]">
                  Tell us about your research idea
                </h2>
                <p className="text-xs text-[#627084] mt-0.5">
                  Use everyday words — our AI team will help structure the science.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#344256] mb-1.5">
                  Research Title <span className="text-[#B42318]">*</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Example: Sunlight and Basil Plant Growth"
                  className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] px-4 py-2.5 text-sm text-[#344256] placeholder:text-[#8E9AAE] focus:outline-none focus:border-[#648DE5] focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-[#344256] mb-1.5">
                  Research Question <span className="text-[#B42318]">*</span>
                </label>
                <input
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Does sunlight affect plant growth?"
                  className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] px-4 py-2.5 text-sm text-[#344256] placeholder:text-[#8E9AAE] focus:outline-none focus:border-[#648DE5] focus:bg-white transition-colors"
                />
                <p className="text-xs text-[#7B8798] mt-1">
                  Try starting with &ldquo;Does...&rdquo;, &ldquo;How does...&rdquo;, or &ldquo;What is the relationship between...&rdquo;
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-[#344256] mb-1.5">
                    Research Field
                  </label>
                  <ResearchFieldSelect
                    value={field}
                    onChange={setField}
                    placeholder="Search all fields or type your own..."
                  />
                  <p className="text-[11px] text-[#7B8798] mt-1">
                    Can&apos;t find your field? Type it and select &ldquo;Use custom field&rdquo;.
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-[#344256] mb-1.5">
                    Research Objectives (optional)
                  </label>
                  <input
                    type="text"
                    value={objectives}
                    onChange={(e) => setObjectives(e.target.value)}
                    placeholder="Compare growth across light hours"
                    className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] px-4 py-2.5 text-sm text-[#344256] placeholder:text-[#8E9AAE] focus:outline-none focus:border-[#648DE5] focus:bg-white transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-[#344256] mb-1.5">
                  Short Description (optional)
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Share any context, background observations, or what you hope to learn."
                  className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] px-4 py-2.5 text-sm text-[#344256] placeholder:text-[#8E9AAE] focus:outline-none focus:border-[#648DE5] focus:bg-white transition-colors resize-none"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#344256]">
                  Upload your data (or research from papers)
                </h2>
                <p className="text-xs text-[#627084] mt-0.5">
                  Upload a CSV or Excel file to unlock descriptive statistics, correlations, and OLS regression.
                </p>
              </div>

              {/* Segmented mode selector */}
              <div className="inline-flex p-1 rounded-xl bg-[#F1F5FC] gap-1">
                <button
                  type="button"
                  onClick={() => setWorkflowMode('full')}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    workflowMode === 'full' ? 'bg-white text-[#344256] shadow-sm' : 'text-[#627084] hover:text-[#344256]'
                  }`}
                >
                  Data + Papers (Recommended)
                </button>
                <button
                  type="button"
                  onClick={() => setWorkflowMode('literature_only')}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    workflowMode === 'literature_only' ? 'bg-white text-[#344256] shadow-sm' : 'text-[#627084] hover:text-[#344256]'
                  }`}
                >
                  Papers Only (No Data Yet)
                </button>
              </div>

              {workflowMode === 'full' ? (
                <div className="space-y-4">
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const file = e.dataTransfer.files[0];
                      if (file) void handleFile(file);
                    }}
                    className="rounded-2xl border-2 border-dashed border-[#CFDDF8] bg-[#F8FAFF] p-8 text-center"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv,.xlsx,.xls"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleFile(file);
                      }}
                    />
                    <div className="w-12 h-12 rounded-2xl bg-[#E8F0FF] text-[#648DE5] flex items-center justify-center mx-auto mb-3">
                      <UploadCloud className="w-6 h-6" />
                    </div>
                    <p className="font-semibold text-sm text-[#344256]">
                      {uploading ? 'Checking your spreadsheet...' : 'Drop your CSV or Excel file here'}
                    </p>
                    <p className="text-xs text-[#627084] mt-1">Supports .csv, .xlsx, and .xls files up to 12 MB</p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                      <button
                        type="button"
                        disabled={uploading}
                        onClick={() => fileInputRef.current?.click()}
                        className="rounded-xl bg-[#648DE5] hover:bg-[#4F78D3] text-white px-4 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                      >
                        Choose File
                      </button>
                      <button
                        type="button"
                        disabled={uploading}
                        onClick={() => void handleUseSample()}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#EEE9FF] hover:bg-[#E1D8FD] text-[#5B4A9E] px-4 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Try sample plant-growth data
                      </button>
                    </div>
                  </div>

                  {dataset && (
                    <div className="rounded-2xl border border-[#DDF5ED] bg-[#F4FBF8] p-5 space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3">
                          <div className="w-10 h-10 rounded-xl bg-[#DDF5ED] text-[#27766A] flex items-center justify-center shrink-0">
                            <FileSpreadsheet className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-[#344256]">{dataset.originalName}</p>
                            <p className="text-xs text-[#627084] mt-0.5 tabular-nums">
                              {dataset.fileType} · {dataset.rowCount} rows · {dataset.columnCount} columns ·{' '}
                              {dataset.missingTotal} missing values
                              {dataset.isSample ? ' · Demo sample dataset' : ''}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setDataset(null)}
                          className="p-2 rounded-lg text-[#627084] hover:text-[#B42318] hover:bg-white cursor-pointer"
                          title="Remove dataset"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Instant Data Preview Table */}
                      <div className="overflow-x-auto rounded-xl border border-[#E8EDF5] bg-white">
                        <table className="w-full text-xs">
                          <thead className="bg-[#F8FAFF] border-b border-[#E8EDF5]">
                            <tr>
                              {dataset.columns.map((c) => (
                                <th
                                  key={c.name}
                                  className="px-3 py-2 text-left font-semibold text-[#344256] whitespace-nowrap"
                                >
                                  {c.name}
                                  <span className="ml-1 font-normal text-[#7B8798]">({c.type})</span>
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#EEF2F8]">
                            {dataset.previewRows.slice(0, 5).map((row, idx) => (
                              <tr key={idx} className="hover:bg-[#F8FAFF]">
                                {dataset.columns.map((c) => (
                                  <td
                                    key={c.name}
                                    className="px-3 py-2 text-[#344256] tabular-nums whitespace-nowrap"
                                  >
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
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl bg-[#EEE9FF]/50 border border-[#DCD3FB] p-6 flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-white text-[#5B4A9E] flex items-center justify-center shrink-0">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-[#344256]">Literature-based research selected</h3>
                    <p className="text-xs text-[#627084] mt-1 leading-relaxed">
                      Your AI team will search OpenAlex and CrossRef for real peer-reviewed scientific papers, summarize findings and gaps, draft testable hypotheses, review quality, and write a full academic report. You can always upload data later.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#344256]">
                  Review your research setup
                </h2>
                <p className="text-xs text-[#627084] mt-0.5">
                  Double-check everything before your seven AI agents get to work.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-xl bg-[#F8FAFF] border border-[#E8EDF5] p-4 space-y-2">
                  <p className="text-xs font-medium text-[#7B8798]">Research Details</p>
                  <p className="text-sm font-semibold text-[#344256]">{title}</p>
                  <p className="text-xs text-[#344256] leading-relaxed">&ldquo;{question}&rdquo;</p>
                  <p className="text-xs text-[#627084]">{field}</p>
                  {objectives && <p className="text-xs text-[#627084]">Goal: {objectives}</p>}
                </div>

                <div className="rounded-xl bg-[#F8FAFF] border border-[#E8EDF5] p-4 space-y-2">
                  <p className="text-xs font-medium text-[#7B8798]">Data Source</p>
                  {dataset ? (
                    <>
                      <p className="text-sm font-semibold text-[#344256]">{dataset.originalName}</p>
                      <p className="text-xs text-[#627084] tabular-nums">
                        {dataset.rowCount} rows · {dataset.columnCount} columns · {dataset.missingTotal} missing
                      </p>
                      <p className="text-xs text-[#27766A]">
                        Ready for descriptive stats, correlation, and OLS regression.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-semibold text-[#344256]">Literature-Only Research</p>
                      <p className="text-xs text-[#627084]">
                        Real published papers will be retrieved from OpenAlex and CrossRef.
                      </p>
                    </>
                  )}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-[#344256] mb-3">
                  Seven AI agents ready to collaborate
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {AGENT_ROSTER.map((agent) => (
                    <div
                      key={agent.id}
                      className="flex items-center gap-2.5 p-3 rounded-xl border border-[#E8EDF5] bg-white"
                    >
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: agent.accentBg, color: agent.accentText }}
                      >
                        <AgentIcon agentId={agent.id} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#344256] truncate">{agent.name}</p>
                        <p className="text-[11px] text-[#7B8798] truncate">{agent.role}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="text-center py-6 space-y-5 max-w-lg mx-auto">
              <div className="w-16 h-16 rounded-2xl bg-[#E8F0FF] text-[#648DE5] flex items-center justify-center mx-auto">
                <Play className="w-7 h-7 ml-0.5" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-bold text-[#344256]">
                  Ready to begin your research?
                </h2>
                <p className="text-sm text-[#627084] mt-2 leading-relaxed">
                  Click <strong>Start Research</strong> to launch all seven AI agents. You will watch each agent work live, inspect real scientific papers and statistical tests, and receive a full downloadable report.
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAFF] border border-[#E8EDF5] p-4 text-left text-xs text-[#627084] space-y-1">
                <p>
                  <strong className="text-[#344256]">Project:</strong> {title}
                </p>
                <p>
                  <strong className="text-[#344256]">Question:</strong> {question}
                </p>
                <p>
                  <strong className="text-[#344256]">Data:</strong> {dataset ? dataset.originalName : 'Literature-only mode'}
                </p>
              </div>
              <button
                type="button"
                disabled={starting}
                onClick={() => void handleStartResearch()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#648DE5] hover:bg-[#4F78D3] text-white px-7 py-3.5 text-sm font-semibold shadow-sm transition-colors cursor-pointer disabled:opacity-60"
              >
                <Play className="w-4 h-4" />
                {starting ? 'Starting your team...' : 'Start Research'}
              </button>
            </div>
          )}

          {/* Footer Step Navigation */}
          <div className="mt-8 pt-5 border-t border-[#EEF2F8] flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              disabled={step === 1 || starting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium text-[#627084] hover:bg-[#F3F6FD] hover:text-[#344256] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>
            {step < 4 && (
              <button
                type="button"
                onClick={goNext}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#648DE5] hover:bg-[#4F78D3] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Continue
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
