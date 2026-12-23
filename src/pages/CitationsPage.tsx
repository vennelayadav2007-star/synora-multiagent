import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ExternalLink,
  Copy,
  Check,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { api } from '../lib/api';
import type { CitationVerificationRecord, ProjectDetailResponse } from '../types';

interface CitationsPageProps {
  detail: ProjectDetailResponse | null;
  onRefreshDetail: (id: string) => void;
}

export function CitationStatusBadge({ status }: { status: 'verified' | 'partial' | 'unverified' }) {
  if (status === 'verified') {
    return (
      <span className="inline-flex items-center gap-1 rounded-lg bg-[#DDF5ED] text-[#27766A] px-2.5 py-1 text-[11px] font-semibold">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Verified
      </span>
    );
  }
  if (status === 'partial') {
    return (
      <span className="inline-flex items-center gap-1 rounded-lg bg-[#FFF0E3] text-[#9A5420] px-2.5 py-1 text-[11px] font-semibold">
        <AlertTriangle className="w-3.5 h-3.5" />
        Partial Match
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-lg bg-[#FEECEB] text-[#B42318] px-2.5 py-1 text-[11px] font-semibold">
      <XCircle className="w-3.5 h-3.5" />
      Unverified
    </span>
  );
}

export function CitationsPage({ detail, onRefreshDetail }: CitationsPageProps) {
  const [title, setTitle] = useState('');
  const [authors, setAuthors] = useState('');
  const [year, setYear] = useState('');
  const [journal, setJournal] = useState('');
  const [doi, setDoi] = useState('');

  const [records, setRecords] = useState<CitationVerificationRecord[]>(detail?.citations ?? []);
  const [verifying, setVerifying] = useState(false);
  const [verifyingAll, setVerifyingAll] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadCitations = async () => {
    try {
      const list = await api.listCitations(detail?.project.id ?? null);
      setRecords(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load citation history.');
    }
  };

  useEffect(() => {
    void loadCitations();
  }, [detail?.project.id]);

  const handleVerifyOne = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !doi.trim()) {
      setError('Enter a paper title or a DOI to verify.');
      return;
    }
    setError(null);
    setNotice(null);
    setVerifying(true);
    try {
      const record = await api.verifyCitation({
        projectId: detail?.project.id ?? null,
        title: title.trim() || doi.trim(),
        authors: authors.trim(),
        year: year ? Number(year) : null,
        journal: journal.trim(),
        doi: doi.trim() || null,
      });
      setRecords((prev) => [record, ...prev.filter((r) => r.id !== record.id)]);
      setNotice(
        record.status === 'verified'
          ? 'Citation verified against academic metadata.'
          : record.status === 'partial'
          ? 'Partial match found — review flagged differences below.'
          : 'Could not verify this citation against CrossRef or OpenAlex.'
      );
      if (detail?.project.id) onRefreshDetail(detail.project.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification request failed.');
    } finally {
      setVerifying(false);
    }
  };

  const handleVerifyAll = async () => {
    if (!detail?.project.id) return;
    setError(null);
    setNotice(null);
    setVerifyingAll(true);
    try {
      const results = await api.verifyAllProjectCitations(detail.project.id);
      setRecords(results);
      const verifiedCount = results.filter((r) => r.status === 'verified').length;
      setNotice(`Checked ${results.length} saved project papers (${verifiedCount} verified).`);
      onRefreshDetail(detail.project.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify project papers.');
    } finally {
      setVerifyingAll(false);
    }
  };

  const handleCopyIeee = (rec: CitationVerificationRecord) => {
    void navigator.clipboard.writeText(rec.ieeeCitation);
    setCopiedId(rec.id);
    setTimeout(() => setCopiedId((cur) => (cur === rec.id ? null : cur)), 1800);
  };

  const verifiedCount = records.filter((r) => r.status === 'verified').length;
  const partialCount = records.filter((r) => r.status === 'partial').length;
  const unverifiedCount = records.filter((r) => r.status === 'unverified').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#344256]">
            Citation Verification
          </h1>
          <p className="text-sm text-[#627084] mt-1">
            Validate titles, authors, publication years, and DOIs directly against CrossRef and OpenAlex.
          </p>
        </div>

        {detail && detail.papers.length > 0 && (
          <button
            type="button"
            onClick={() => void handleVerifyAll()}
            disabled={verifyingAll}
            className="inline-flex items-center gap-2 rounded-xl bg-[#48AFA0] hover:bg-[#3A9A8B] text-white px-4 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap self-start"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${verifyingAll ? 'animate-spin' : ''}`} />
            {verifyingAll ? 'Checking All Papers...' : `Verify All Project Papers (${detail.papers.length})`}
          </button>
        )}
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Checks Logged', value: records.length, tone: 'text-[#344256]' },
          { label: 'Verified', value: verifiedCount, tone: 'text-[#27766A]' },
          { label: 'Partial Match', value: partialCount, tone: 'text-[#9A5420]' },
          { label: 'Unverified', value: unverifiedCount, tone: 'text-[#B42318]' },
        ].map((item) => (
          <div key={item.label} className="synora-card p-5">
            <p className="text-xs text-[#627084]">{item.label}</p>
            <p className={`mt-1 font-display text-3xl font-bold tabular-nums ${item.tone}`}>
              {item.value}
            </p>
          </div>
        ))}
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

      {/* Manual Verification Form */}
      <form onSubmit={(e) => void handleVerifyOne(e)} className="synora-card p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-[#344256]">
          Verify a Reference or DOI
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-[#344256] mb-1">
              Paper Title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Attention Is All You Need"
              className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#344256] focus:outline-none focus:border-[#648DE5] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#344256] mb-1">
              DOI (optional but recommended)
            </label>
            <input
              type="text"
              value={doi}
              onChange={(e) => setDoi(e.target.value)}
              placeholder="e.g., 10.1038/nature14539"
              className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#344256] focus:outline-none focus:border-[#648DE5] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#344256] mb-1">
              Authors (comma-separated, optional)
            </label>
            <input
              type="text"
              value={authors}
              onChange={(e) => setAuthors(e.target.value)}
              placeholder="e.g., Yann LeCun, Yoshua Bengio, Geoffrey Hinton"
              className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#344256] focus:outline-none focus:border-[#648DE5] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#344256] mb-1">
              Publication Year (optional)
            </label>
            <input
              type="number"
              value={year}
              onChange={(e) => setYear(e.target.value)}
              placeholder="e.g., 2015"
              className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#344256] focus:outline-none focus:border-[#648DE5] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#344256] mb-1">
              Journal / Venue (optional)
            </label>
            <input
              type="text"
              value={journal}
              onChange={(e) => setJournal(e.target.value)}
              placeholder="e.g., Nature"
              className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] px-3.5 py-2.5 text-sm text-[#344256] focus:outline-none focus:border-[#648DE5] focus:bg-white"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={verifying}
            className="inline-flex items-center gap-2 rounded-xl bg-[#648DE5] hover:bg-[#4F78D3] text-white px-5 py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-60"
          >
            <ShieldCheck className="w-4 h-4" />
            {verifying ? 'Verifying...' : 'Verify Citation'}
          </button>
        </div>
      </form>

      {/* Verification Log */}
      <section className="space-y-4">
        <h2 className="font-display text-lg font-semibold text-[#344256]">
          Verification History ({records.length})
        </h2>
        {records.length === 0 ? (
          <div className="synora-card p-10 text-center space-y-2">
            <ShieldCheck className="w-10 h-10 text-[#648DE5] mx-auto" />
            <h3 className="font-display text-base font-semibold text-[#344256]">
              No citation checks yet
            </h3>
            <p className="text-xs text-[#627084] max-w-md mx-auto">
              Enter any title or DOI above, or verify all papers saved inside your active project. SYNORA never marks an unconfirmed source as verified.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {records.map((rec) => (
              <article key={rec.id} className="synora-card p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <CitationStatusBadge status={rec.status} />
                      <span className="text-[11px] text-[#7B8798] tabular-nums">
                        Match confidence: {Math.round(rec.confidenceScore <= 1 && rec.confidenceScore > 0 ? rec.confidenceScore * 100 : rec.confidenceScore)}%
                      </span>
                      <span className="text-[11px] text-[#7B8798]">
                        Source: {rec.sourceChecked}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-semibold text-[#344256] leading-snug">
                      {rec.matchedTitle || rec.inputTitle}
                    </h3>
                    <p className="text-xs text-[#627084]">
                      {(rec.matchedAuthors.length > 0 ? rec.matchedAuthors.join(', ') : rec.inputAuthors) ||
                        'Authors not provided'}
                      {(rec.matchedYear ?? rec.inputYear) ? ` · ${rec.matchedYear ?? rec.inputYear}` : ''}
                      {(rec.matchedJournal || rec.inputJournal) ? ` · ${rec.matchedJournal || rec.inputJournal}` : ''}
                    </p>
                    {rec.matchedDoi && (
                      <p className="text-[11px] font-mono text-[#7B8798]">DOI: {rec.matchedDoi}</p>
                    )}
                  </div>

                  {rec.matchedUrl && (
                    <a
                      href={rec.matchedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#E8F0FF] hover:bg-[#D8E5FE] text-[#3A5BA0] px-3.5 py-2 text-xs font-semibold whitespace-nowrap shrink-0 self-start"
                    >
                      Source Link
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                {rec.issues.length > 0 && (
                  <div className="rounded-xl bg-[#FFF0E3] border border-[#F2D3B5] p-3 space-y-1">
                    <p className="text-[11px] font-semibold text-[#9A5420]">Flagged Details</p>
                    <ul className="text-xs text-[#7D4216] list-disc list-inside space-y-0.5">
                      {rec.issues.map((issue, idx) => (
                        <li key={idx}>{issue}</li>
                      ))}
                    </ul>
                  </div>
                )}

                <div className="rounded-xl bg-[#F8FAFF] border border-[#E8EDF5] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold text-[#7B8798] uppercase tracking-wider mb-0.5">
                      Formatted IEEE Citation
                    </p>
                    <p className="text-xs text-[#344256] leading-relaxed">{rec.ieeeCitation}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyIeee(rec)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white border border-[#E8EDF5] hover:border-[#648DE5] px-3 py-1.5 text-xs font-semibold text-[#344256] cursor-pointer shrink-0 self-start sm:self-center"
                  >
                    {copiedId === rec.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#27766A]" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        Copy IEEE
                      </>
                    )}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
