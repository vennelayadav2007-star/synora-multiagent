import { useState, useEffect } from 'react';
import {
  FileDown,
  FileText,
  Save,
  Edit3,
  Eye,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../lib/api';
import {
  downloadIeeePaperAsDocx,
  downloadIeeePaperAsPdf,
  downloadReportAsDocx,
  downloadReportAsPdf,
  IEEE_SECTION_META,
  REPORT_SECTION_META,
} from '../lib/exportReport';
import type {
  IeeePaper,
  IeeePaperSections,
  ProjectDetailResponse,
  ResearchReport,
  ResearchReportSections,
  UserSettings,
} from '../types';
import type { NavRoute } from './HomeDashboard';

interface ReportsPageProps {
  detail: ProjectDetailResponse | null;
  allReports: (ResearchReport & { projectTitle: string; projectField: string })[];
  settings?: UserSettings;
  onReportSaved: (report: ResearchReport) => void;
  onRefreshDetail?: (id: string) => void;
  onSelectProjectById: (projectId: string) => void;
  onNavigate: (route: NavRoute) => void;
}

export function ReportsPage({
  detail,
  allReports,
  settings,
  onReportSaved,
  onRefreshDetail,
  onSelectProjectById,
  onNavigate,
}: ReportsPageProps) {
  const report = detail?.report ?? null;
  const [docType, setDocType] = useState<'report14' | 'ieee'>('report14');
  const [mode, setMode] = useState<'preview' | 'edit'>('preview');

  const [draft, setDraft] = useState<ResearchReportSections | null>(report?.sections ?? null);
  const [ieee, setIeee] = useState<IeeePaper | null>(detail?.ieeePaper ?? null);
  const [authorsLine, setAuthorsLine] = useState(
    detail?.ieeePaper?.authorsLine ?? settings?.researcherName ?? 'Shanmuga Priya'
  );
  const [affiliation, setAffiliation] = useState(
    detail?.ieeePaper?.affiliation ?? settings?.institution ?? ''
  );

  const [saving, setSaving] = useState(false);
  const [generatingIeee, setGeneratingIeee] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [reportError, setReportError] = useState<string | null>(null);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  useEffect(() => {
    setDraft(report?.sections ?? null);
    setIeee(detail?.ieeePaper ?? null);
    setAuthorsLine(detail?.ieeePaper?.authorsLine ?? settings?.researcherName ?? 'Shanmuga Priya');
    setAffiliation(detail?.ieeePaper?.affiliation ?? settings?.institution ?? '');
    setMode('preview');
    setReportError(null);
  }, [detail?.project.id, report?.id, report?.updatedAt, detail?.ieeePaper?.updatedAt]);

  const showNotice = (msg: string) => {
    setSavedToast(msg);
    setTimeout(() => setSavedToast((cur) => (cur === msg ? null : cur)), 2800);
  };

  const handleSaveReport = async () => {
    if (!detail || !draft) return;
    setSaving(true);
    setReportError(null);
    try {
      const updated = await api.saveReport(detail.project.id, draft.title || detail.project.title, draft);
      onReportSaved(updated);
      showNotice('14-section report edits saved successfully.');
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Unable to save report edits.');
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateIeee = async () => {
    if (!detail) return;
    setGeneratingIeee(true);
    setReportError(null);
    try {
      const generated = await api.generateIeeePaper(detail.project.id, {
        authorsLine: authorsLine.trim(),
        affiliation: affiliation.trim(),
      });
      setIeee(generated);
      setDocType('ieee');
      setMode('preview');
      showNotice('IEEE-formatted research paper generated.');
      if (onRefreshDetail) onRefreshDetail(detail.project.id);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Unable to generate IEEE paper.');
    } finally {
      setGeneratingIeee(false);
    }
  };

  const handleSaveIeee = async () => {
    if (!detail || !ieee) return;
    setSaving(true);
    setReportError(null);
    try {
      const updated = await api.saveIeeePaper(detail.project.id, {
        title: ieee.sections.title || ieee.title,
        authorsLine,
        affiliation,
        sections: ieee.sections,
        citationCount: ieee.citationCount,
        verifiedCitationCount: ieee.verifiedCitationCount,
      });
      setIeee(updated);
      showNotice('IEEE paper edits saved successfully.');
      if (onRefreshDetail) onRefreshDetail(detail.project.id);
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Unable to save IEEE paper.');
    } finally {
      setSaving(false);
    }
  };

  const handlePdf = async () => {
    setExportingPdf(true);
    setReportError(null);
    try {
      if (docType === 'ieee' && ieee) {
        await downloadIeeePaperAsPdf({ ...ieee, authorsLine, affiliation });
      } else if (draft) {
        await downloadReportAsPdf(draft.title || detail?.project.title || 'SYNORA Report', draft);
      }
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Could not generate PDF file.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleDocx = async () => {
    setExportingDocx(true);
    setReportError(null);
    try {
      if (docType === 'ieee' && ieee) {
        await downloadIeeePaperAsDocx({ ...ieee, authorsLine, affiliation });
      } else if (draft) {
        await downloadReportAsDocx(draft.title || detail?.project.title || 'SYNORA Report', draft);
      }
    } catch (err) {
      setReportError(err instanceof Error ? err.message : 'Could not generate DOCX file.');
    } finally {
      setExportingDocx(false);
    }
  };

  const activeDocExists = docType === 'ieee' ? Boolean(ieee) : Boolean(draft);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#344256]">
            Research Reports &amp; IEEE Papers
          </h1>
          <p className="text-sm text-[#627084] mt-1">
            Preview, edit, save, and export 14-section reports and IEEE-formatted academic papers as PDF or DOCX.
          </p>
        </div>

        {activeDocExists && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-xl bg-[#EEF2F9]">
              <button
                type="button"
                onClick={() => setMode('preview')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  mode === 'preview' ? 'bg-white text-[#344256] shadow-sm' : 'text-[#627084]'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                Preview
              </button>
              <button
                type="button"
                onClick={() => setMode('edit')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  mode === 'edit' ? 'bg-white text-[#344256] shadow-sm' : 'text-[#627084]'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit
              </button>
            </div>

            {mode === 'edit' && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void (docType === 'ieee' ? handleSaveIeee() : handleSaveReport())}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#48AFA0] hover:bg-[#3A9A8B] text-white px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            )}

            <button
              type="button"
              disabled={exportingPdf}
              onClick={() => void handlePdf()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#648DE5] hover:bg-[#4F78D3] text-white px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <FileDown className="w-3.5 h-3.5" />
              {exportingPdf ? 'Building...' : docType === 'ieee' ? 'IEEE PDF' : 'Download PDF'}
            </button>
            <button
              type="button"
              disabled={exportingDocx}
              onClick={() => void handleDocx()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#EEE9FF] hover:bg-[#DFD6FC] text-[#5B4A9E] px-4 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <FileDown className="w-3.5 h-3.5" />
              {exportingDocx ? 'Building...' : docType === 'ieee' ? 'IEEE DOCX' : 'Download DOCX'}
            </button>
          </div>
        )}
      </div>

      {/* Document Format Switcher */}
      <div className="inline-flex p-1 rounded-xl bg-[#EEF2F9]">
        <button
          type="button"
          onClick={() => {
            setDocType('report14');
            setMode('preview');
          }}
          className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            docType === 'report14' ? 'bg-white text-[#344256] shadow-sm' : 'text-[#627084]'
          }`}
        >
          14-Section Report
        </button>
        <button
          type="button"
          onClick={() => {
            setDocType('ieee');
            setMode('preview');
          }}
          className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            docType === 'ieee' ? 'bg-white text-[#344256] shadow-sm' : 'text-[#627084]'
          }`}
        >
          IEEE Research Paper
        </button>
      </div>

      {savedToast && (
        <div className="rounded-xl bg-[#DDF5ED] border border-[#B5E5D5] px-4 py-2.5 text-xs font-semibold text-[#27766A] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {savedToast}
        </div>
      )}

      {reportError && (
        <div className="rounded-xl bg-[#FEECEB] border border-[#F5C2BE] px-4 py-2.5 text-xs font-semibold text-[#B42318] flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {reportError}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Saved Reports Sidebar List */}
        <aside className="xl:col-span-3 space-y-3">
          <div className="synora-card p-4">
            <h2 className="text-xs font-semibold text-[#7B8798] mb-3">
              Previous Reports ({allReports.length})
            </h2>
            {allReports.length === 0 ? (
              <p className="text-xs text-[#7B8798] leading-relaxed">
                Generated reports appear here once your AI research team completes a project.
              </p>
            ) : (
              <div className="space-y-1.5">
                {allReports.map((r) => {
                  const active = detail?.project.id === r.projectId;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => onSelectProjectById(r.projectId)}
                      className={`w-full text-left p-2.5 rounded-xl transition-colors cursor-pointer ${
                        active ? 'bg-[#E8F0FF] text-[#3A5BA0]' : 'hover:bg-[#F8FAFF] text-[#344256]'
                      }`}
                    >
                      <p className="text-xs font-semibold truncate">{r.title}</p>
                      <p className="text-[11px] text-[#7B8798] truncate mt-0.5">
                        {r.projectField} · {new Date(r.updatedAt).toLocaleDateString()}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </aside>

        {/* Main Document Canvas */}
        <div className="xl:col-span-9 space-y-5">
          {docType === 'report14' ? (
            !draft ? (
              <div className="synora-card p-12 text-center space-y-3">
                <FileText className="w-10 h-10 text-[#648DE5] mx-auto" />
                <h2 className="font-display text-lg font-semibold text-[#344256]">
                  No report selected yet
                </h2>
                <p className="text-sm text-[#627084] max-w-md mx-auto">
                  Complete a research workflow and the Report Agent will compile all 14 academic sections with real statistics and verified references.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate(detail ? 'experiments' : 'new')}
                  className="mt-2 rounded-xl bg-[#648DE5] hover:bg-[#4F78D3] text-white px-5 py-2.5 text-sm font-semibold cursor-pointer"
                >
                  {detail ? 'Open Live Monitor' : 'Start New Research'}
                </button>
              </div>
            ) : (
              <div className="synora-card p-7 sm:p-10 space-y-7">
                <div className="border-b border-[#EEF2F8] pb-5">
                  <p className="text-xs font-semibold text-[#648DE5]">
                    SYNORA Academic Report · 14 Sections
                  </p>
                  {mode === 'edit' ? (
                    <input
                      type="text"
                      value={draft.title}
                      onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                      className="mt-2 w-full font-display text-2xl font-bold text-[#344256] rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] px-3 py-2 focus:outline-none focus:border-[#648DE5]"
                    />
                  ) : (
                    <h2 className="mt-2 font-display text-2xl sm:text-3xl font-bold text-[#344256]">
                      {draft.title}
                    </h2>
                  )}
                </div>

                {REPORT_SECTION_META.filter((m) => m.key !== 'title').map((meta) => (
                  <section key={meta.key} className="space-y-2">
                    <h3 className="font-display text-base font-semibold text-[#344256]">
                      {meta.label}
                    </h3>
                    {mode === 'edit' ? (
                      <textarea
                        rows={meta.key === 'references' ? 6 : 4}
                        value={draft[meta.key] ?? ''}
                        onChange={(e) => setDraft({ ...draft, [meta.key]: e.target.value })}
                        className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] p-3.5 text-sm text-[#344256] leading-relaxed focus:outline-none focus:border-[#648DE5] focus:bg-white"
                      />
                    ) : (
                      <p className="text-sm text-[#425269] leading-relaxed whitespace-pre-line">
                        {draft[meta.key]}
                      </p>
                    )}
                  </section>
                ))}
              </div>
            )
          ) : (
            <div className="space-y-5">
              {/* IEEE Metadata & Generate Controls */}
              <div className="synora-card p-5 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[#344256] mb-1">
                      Author(s) Line
                    </label>
                    <input
                      type="text"
                      value={authorsLine}
                      onChange={(e) => setAuthorsLine(e.target.value)}
                      placeholder="e.g., Shanmuga Priya"
                      className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] px-3 py-2 text-xs text-[#344256]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#344256] mb-1">
                      Department / Affiliation
                    </label>
                    <input
                      type="text"
                      value={affiliation}
                      onChange={(e) => setAffiliation(e.target.value)}
                      placeholder="Enter your real department or affiliation"
                      className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] px-3 py-2 text-xs text-[#344256]"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-[#627084] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#27766A]" />
                    <span>
                      {ieee
                        ? `Citations verified: ${ieee.verifiedCitationCount} of ${ieee.citationCount} referenced sources`
                        : 'Only retrieved project papers and real stats are included — zero fabricated data.'}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={!detail || generatingIeee}
                    onClick={() => void handleGenerateIeee()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#648DE5] to-[#8774DE] hover:from-[#547DD6] hover:to-[#7864D2] text-white px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {generatingIeee ? 'Generating IEEE Paper...' : ieee ? 'Regenerate IEEE Paper' : 'Generate IEEE Paper'}
                  </button>
                </div>
              </div>

              {!ieee ? (
                <div className="synora-card p-12 text-center space-y-3">
                  <FileText className="w-10 h-10 text-[#9B89E0] mx-auto" />
                  <h2 className="font-display text-lg font-semibold text-[#344256]">
                    No IEEE paper generated yet
                  </h2>
                  <p className="text-sm text-[#627084] max-w-md mx-auto">
                    {detail
                      ? 'Click "Generate IEEE Paper" above to structure your research into Title, Abstract, Keywords, Roman-numeral IEEE sections, and References.'
                      : 'Select or create a research project first to generate an IEEE academic paper.'}
                  </p>
                </div>
              ) : (
                <div className="synora-card p-7 sm:p-10 space-y-6 bg-white/95">
                  <div className="text-center border-b border-[#E8EDF5] pb-5 space-y-1.5">
                    {mode === 'edit' ? (
                      <input
                        type="text"
                        value={ieee.sections.title}
                        onChange={(e) =>
                          setIeee({
                            ...ieee,
                            title: e.target.value,
                            sections: { ...ieee.sections, title: e.target.value },
                          })
                        }
                        className="w-full text-center font-serif text-2xl font-bold text-[#1F2937] rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] px-3 py-2"
                      />
                    ) : (
                      <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1F2937] leading-tight">
                        {ieee.sections.title || ieee.title}
                      </h2>
                    )}
                    {authorsLine && <p className="font-serif text-sm text-[#374151]">{authorsLine}</p>}
                    {affiliation && <p className="font-serif text-xs italic text-[#6B7280]">{affiliation}</p>}
                  </div>

                  {IEEE_SECTION_META.map((meta) => {
                    const key = meta.key as keyof IeeePaperSections;
                    return (
                      <section key={key} className="space-y-2">
                        <h3
                          className={`font-serif text-sm font-bold text-[#1F2937] ${
                            key === 'references' ? 'text-center tracking-wider' : ''
                          }`}
                        >
                          {meta.label}
                        </h3>
                        {mode === 'edit' ? (
                          <textarea
                            rows={key === 'keywords' ? 2 : key === 'references' ? 6 : 4}
                            value={ieee.sections[key] ?? ''}
                            onChange={(e) =>
                              setIeee({
                                ...ieee,
                                sections: { ...ieee.sections, [key]: e.target.value },
                              })
                            }
                            className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] p-3.5 text-sm text-[#1F2937] leading-relaxed focus:outline-none focus:border-[#648DE5] focus:bg-white"
                          />
                        ) : (
                          <p className="font-serif text-sm text-[#374151] leading-relaxed whitespace-pre-line">
                            {ieee.sections[key] || '—'}
                          </p>
                        )}
                      </section>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

