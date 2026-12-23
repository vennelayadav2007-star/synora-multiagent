import { useMemo, useState } from 'react';
import {
  BookOpen,
  Search,
  ExternalLink,
  AlertCircle,
  Sparkles,
  ShieldCheck,
  Columns2,
  X,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../lib/api';
import { CitationStatusBadge } from './CitationsPage';
import type { LiteratureSynthesis, ProjectDetailResponse, ScientificPaper } from '../types';

interface ResearchPapersPageProps {
  detail: ProjectDetailResponse | null;
  allPapers: (ScientificPaper & { projectTitle: string })[];
  onRefreshDetail?: (id: string) => void;
}

type PaperCardData = {
  id: string;
  title: string;
  authors: string[];
  year: number | null;
  journal: string;
  abstract: string;
  source: string;
  doi: string | null;
  url: string | null;
  citedByCount: number;
  relevanceScore?: number;
  aiSummary?: string;
  projectTitle?: string;
  verificationStatus?: 'verified' | 'partial' | 'unverified';
};

export function ResearchPapersPage({ detail, allPapers, onRefreshDetail }: ResearchPapersPageProps) {
  const [scope, setScope] = useState<'project' | 'all' | 'search'>(
    detail && detail.papers.length > 0 ? 'project' : 'search'
  );
  const [query, setQuery] = useState(detail?.project.question ?? '');
  const [searchResults, setSearchResults] = useState<Omit<ScientificPaper, 'projectId' | 'aiSummary'>[]>([]);
  const [searchSource, setSearchSource] = useState<string>('');
  const [warning, setWarning] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  const [sortBy, setSortBy] = useState<'relevance' | 'citations' | 'newest'>('relevance');
  const [groupBy, setGroupBy] = useState<'none' | 'year' | 'journal' | 'author'>('none');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const [synthesis, setSynthesis] = useState<LiteratureSynthesis | null>(
    detail?.literatureSynthesis ?? null
  );
  const [synthesizing, setSynthesizing] = useState(false);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [localVerifyMap, setLocalVerifyMap] = useState<
    Record<string, 'verified' | 'partial' | 'unverified'>
  >({});

  const activeSynthesis = synthesis ?? detail?.literatureSynthesis ?? null;

  const rawList: PaperCardData[] = useMemo(() => {
    if (scope === 'project') return detail?.papers ?? [];
    if (scope === 'all') return allPapers;
    return searchResults;
  }, [scope, detail?.papers, allPapers, searchResults]);

  const sortedList = useMemo(() => {
    const copy = [...rawList];
    if (sortBy === 'citations') {
      copy.sort((a, b) => (b.citedByCount ?? 0) - (a.citedByCount ?? 0));
    } else if (sortBy === 'newest') {
      copy.sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
    } else {
      copy.sort((a, b) => (b.relevanceScore ?? 0) - (a.relevanceScore ?? 0));
    }
    return copy;
  }, [rawList, sortBy]);

  const groupedList = useMemo(() => {
    if (groupBy === 'none') return [{ label: '', papers: sortedList }];
    const map = new Map<string, PaperCardData[]>();
    for (const p of sortedList) {
      let key = 'Unspecified';
      if (groupBy === 'year') key = p.year ? String(p.year) : 'Year unknown';
      else if (groupBy === 'journal') key = p.journal || 'Unknown venue';
      else if (groupBy === 'author') key = p.authors[0] || 'Unknown author';
      const bucket = map.get(key) ?? [];
      bucket.push(p);
      map.set(key, bucket);
    }
    return [...map.entries()]
      .sort((a, b) => (groupBy === 'year' ? b[0].localeCompare(a[0]) : a[0].localeCompare(b[0])))
      .map(([label, papers]) => ({ label, papers }));
  }, [sortedList, groupBy]);

  const selectedPapers = useMemo(
    () => sortedList.filter((p) => selectedIds.includes(p.id)),
    [sortedList, selectedIds]
  );

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearching(true);
    setWarning(null);
    setNotice(null);
    setScope('search');
    setSelectedIds([]);
    try {
      const resp = await api.searchPapers(query.trim());
      setSearchResults(resp.papers);
      setSearchSource(resp.sourceUsed);
      if (resp.warning) setWarning(resp.warning);
    } catch (err) {
      setWarning(err instanceof Error ? err.message : 'Unable to search OpenAlex right now.');
    } finally {
      setSearching(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  };

  const handleSynthesize = async () => {
    const sourcePapers = selectedPapers.length >= 2 ? selectedPapers : sortedList;
    if (sourcePapers.length === 0) {
      setWarning('Search or save at least one paper before generating a literature review.');
      return;
    }
    setSynthesizing(true);
    setWarning(null);
    setNotice(null);
    try {
      const result = await api.synthesizeLiterature({
        projectId: detail?.project.id ?? null,
        query: query.trim() || detail?.project.question || 'Literature Review',
        papers: sourcePapers.slice(0, 12).map((p) => ({
          title: p.title,
          authors: p.authors,
          year: p.year,
          journal: p.journal,
          abstract: p.abstract,
          citedByCount: p.citedByCount,
        })),
      });
      setSynthesis(result);
      setNotice(`Structured literature review generated from ${result.paperCount} real papers.`);
      if (detail?.project.id && onRefreshDetail) onRefreshDetail(detail.project.id);
    } catch (err) {
      setWarning(err instanceof Error ? err.message : 'Could not synthesize literature review.');
    } finally {
      setSynthesizing(false);
    }
  };

  const handleVerifyPaper = async (paper: PaperCardData) => {
    setVerifyingId(paper.id);
    setWarning(null);
    try {
      const rec = await api.verifyCitation({
        projectId: detail?.project.id ?? null,
        paperId: scope === 'project' ? paper.id : null,
        title: paper.title,
        authors: paper.authors.join(', '),
        year: paper.year,
        doi: paper.doi,
        journal: paper.journal,
      });
      setLocalVerifyMap((prev) => ({ ...prev, [paper.id]: rec.status }));
      if (detail?.project.id && onRefreshDetail) onRefreshDetail(detail.project.id);
    } catch (err) {
      setWarning(err instanceof Error ? err.message : 'Citation verification failed.');
    } finally {
      setVerifyingId(null);
    }
  };

  const renderCard = (paper: PaperCardData) => {
    const isChecked = selectedIds.includes(paper.id);
    const vStatus = localVerifyMap[paper.id] ?? paper.verificationStatus;

    return (
      <article
        key={paper.id}
        className={`synora-card p-5 space-y-3 transition-colors ${
          isChecked ? 'ring-2 ring-[#648DE5]' : ''
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <input
              type="checkbox"
              checked={isChecked}
              onChange={() => toggleSelect(paper.id)}
              aria-label={`Select ${paper.title} for comparison`}
              className="mt-1.5 w-4 h-4 accent-[#648DE5] shrink-0 cursor-pointer"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 mb-1">
                {vStatus && <CitationStatusBadge status={vStatus} />}
              </div>
              <h3 className="font-display text-base font-semibold text-[#344256] leading-snug">
                {paper.title}
              </h3>
              <p className="text-xs text-[#627084] mt-1">
                {paper.authors.length > 0 ? paper.authors.join(', ') : 'Author list not provided'}
                <span aria-hidden="true"> · </span>
                {paper.year ?? 'Year n/a'}
                <span aria-hidden="true"> · </span>
                {paper.journal}
              </p>
              <p className="text-xs text-[#7B8798] mt-1 tabular-nums">
                Source: {paper.source}
                {paper.doi ? ` · DOI: ${paper.doi}` : ''}
                {paper.citedByCount > 0 ? ` · ${paper.citedByCount} citations` : ''}
                {paper.projectTitle ? ` · Project: ${paper.projectTitle}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
            <button
              type="button"
              disabled={verifyingId === paper.id}
              onClick={() => void handleVerifyPaper(paper)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#DDF5ED] hover:bg-[#C6EEDF] text-[#27766A] px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              {verifyingId === paper.id ? 'Checking...' : 'Verify'}
            </button>
            {paper.url && (
              <a
                href={paper.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E8F0FF] hover:bg-[#D8E5FE] text-[#3A5BA0] px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
              >
                Open Paper
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        <div className="space-y-2.5 pt-2 border-t border-[#EEF2F8]">
          <div>
            <p className="text-[11px] font-semibold text-[#27766A] mb-1">
              Retrieved Abstract (Published Evidence)
            </p>
            <p className="text-xs text-[#344256] leading-relaxed">{paper.abstract}</p>
          </div>

          {paper.aiSummary && (
            <div className="rounded-xl bg-[#F6F4FF] border border-[#E5DFFD] p-3">
              <p className="text-[11px] font-semibold text-[#5B4A9E] flex items-center gap-1 mb-0.5">
                <Sparkles className="w-3 h-3" />
                AI-Generated Summary
              </p>
              <p className="text-xs text-[#344256] leading-relaxed">{paper.aiSummary}</p>
            </div>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#344256]">
            Smart Literature Review
          </h1>
          <p className="text-sm text-[#627084] mt-1">
            Search OpenAlex &amp; CrossRef, compare studies side by side, spot research gaps, and verify citations.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleSynthesize()}
          disabled={synthesizing || sortedList.length === 0}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#648DE5] to-[#8774DE] hover:from-[#547DD6] hover:to-[#7864D2] text-white px-4 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-60 whitespace-nowrap self-start"
        >
          <Sparkles className="w-3.5 h-3.5" />
          {synthesizing
            ? 'Synthesizing...'
            : selectedPapers.length >= 2
            ? `Review Selected (${selectedPapers.length})`
            : 'Generate Literature Review'}
        </button>
      </div>

      {/* Search Form */}
      <form onSubmit={(e) => void handleSearch(e)} className="synora-card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#7B8798] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search real scientific papers (e.g., sunlight photoperiod plant growth)..."
            className="w-full rounded-xl border border-[#E8EDF5] bg-[#F8FAFF] pl-10 pr-4 py-2.5 text-sm text-[#344256] focus:outline-none focus:border-[#648DE5] focus:bg-white"
          />
        </div>
        <button
          type="submit"
          disabled={searching}
          className="rounded-xl bg-[#648DE5] hover:bg-[#4F78D3] text-white px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
        >
          {searching ? 'Searching...' : 'Search Papers'}
        </button>
      </form>

      {/* Toolbar: Scope + Sort + Group + Compare */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EEF2F9]">
          <button
            type="button"
            onClick={() => {
              setScope('project');
              setSelectedIds([]);
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              scope === 'project' ? 'bg-white text-[#344256] shadow-sm' : 'text-[#627084]'
            }`}
          >
            Current Project ({detail?.papers.length ?? 0})
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('all');
              setSelectedIds([]);
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              scope === 'all' ? 'bg-white text-[#344256] shadow-sm' : 'text-[#627084]'
            }`}
          >
            All Saved ({allPapers.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setScope('search');
              setSelectedIds([]);
            }}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              scope === 'search' ? 'bg-white text-[#344256] shadow-sm' : 'text-[#627084]'
            }`}
          >
            Live Search ({searchResults.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'relevance' | 'citations' | 'newest')}
            aria-label="Sort papers"
            className="rounded-xl border border-[#E8EDF5] bg-white px-3 py-1.5 text-xs font-medium text-[#344256]"
          >
            <option value="relevance">Sort: Relevance</option>
            <option value="citations">Sort: Most Cited</option>
            <option value="newest">Sort: Newest Year</option>
          </select>
          <select
            value={groupBy}
            onChange={(e) => setGroupBy(e.target.value as 'none' | 'year' | 'journal' | 'author')}
            aria-label="Group papers"
            className="rounded-xl border border-[#E8EDF5] bg-white px-3 py-1.5 text-xs font-medium text-[#344256]"
          >
            <option value="none">Group: None</option>
            <option value="year">Group: By Year</option>
            <option value="journal">Group: By Journal</option>
            <option value="author">Group: By First Author</option>
          </select>
          {selectedPapers.length >= 2 && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#EEE9FF] hover:bg-[#DFD6FC] text-[#5B4A9E] px-3.5 py-1.5 text-xs font-semibold cursor-pointer"
            >
              <Columns2 className="w-3.5 h-3.5" />
              Compare ({selectedPapers.length})
            </button>
          )}
        </div>
      </div>

      {warning && (
        <div className="rounded-xl bg-[#FFF0E3] border border-[#F2D3B5] p-3.5 text-xs text-[#9A5420] flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{warning}</span>
        </div>
      )}
      {notice && (
        <div className="rounded-xl bg-[#DDF5ED] border border-[#B5E5D5] p-3.5 text-xs text-[#27766A] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* Structured Literature Synthesis Card */}
      {activeSynthesis && (
        <section className="synora-card p-6 space-y-5 border-[#DCD3FB] bg-[#FAF8FF]/95">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#E8E1FC] pb-3">
            <div>
              <p className="text-[11px] font-semibold text-[#5B4A9E] flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5" />
                Structured Literature Review Synthesis
              </p>
              <p className="text-xs text-[#627084] mt-0.5">
                Grounded in {activeSynthesis.paperCount} retrieved papers · Updated{' '}
                {new Date(activeSynthesis.createdAt).toLocaleDateString()}
              </p>
            </div>
          </div>

          <p className="text-sm text-[#344256] leading-relaxed">{activeSynthesis.overview}</p>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
            {[
              { title: 'Emerging Trends', items: activeSynthesis.trends, bg: 'bg-[#EEF4FF]', text: 'text-[#3A5BA0]' },
              { title: 'Key Findings', items: activeSynthesis.keyFindings, bg: 'bg-[#F4FBF8]', text: 'text-[#27766A]' },
              { title: 'Points of Agreement', items: activeSynthesis.agreements, bg: 'bg-[#F4FBF8]', text: 'text-[#27766A]' },
              { title: 'Contradictions & Debates', items: activeSynthesis.contradictions, bg: 'bg-[#FFF7EE]', text: 'text-[#9A5420]' },
              { title: 'Research Gaps', items: activeSynthesis.researchGaps, bg: 'bg-[#FFF0E3]', text: 'text-[#9A5420]' },
              { title: 'Recommended Directions', items: activeSynthesis.recommendedDirections, bg: 'bg-[#F3EEFF]', text: 'text-[#5B4A9E]' },
            ].map((block) => (
              <div key={block.title} className={`rounded-xl p-3.5 border border-[#E8EDF5] space-y-1.5 ${block.bg}`}>
                <p className={`font-semibold ${block.text}`}>{block.title}</p>
                {block.items.length === 0 ? (
                  <p className="text-[#7B8798]">None identified.</p>
                ) : (
                  <ul className="space-y-1 text-[#344256] list-disc list-inside leading-relaxed">
                    {block.items.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Papers List */}
      {sortedList.length === 0 ? (
        <div className="synora-card p-10 text-center">
          <BookOpen className="w-10 h-10 text-[#9B89E0] mx-auto mb-3" />
          <h2 className="font-display text-base font-semibold text-[#344256]">
            {scope === 'search' ? 'Search OpenAlex & CrossRef' : 'No papers in this view yet'}
          </h2>
          <p className="text-xs text-[#627084] mt-1">
            Enter a research topic above to retrieve genuine peer-reviewed studies with real abstracts and DOI links.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {scope === 'search' && searchSource && (
            <p className="text-xs text-[#627084]">
              Showing {sortedList.length} retrieved results from <strong>{searchSource}</strong>. Select 2–4 papers to compare side by side.
            </p>
          )}
          {groupedList.map((group) => (
            <div key={group.label || 'all'} className="space-y-4">
              {group.label && (
                <h2 className="font-display text-base font-semibold text-[#344256] border-b border-[#E8EDF5] pb-1.5">
                  {group.label} ({group.papers.length})
                </h2>
              )}
              {group.papers.map((p) => renderCard(p))}
            </div>
          ))}
        </div>
      )}

      {/* Side-by-Side Comparison Modal */}
      {compareOpen && selectedPapers.length >= 2 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#344256]/35 backdrop-blur-[2px]">
          <div className="bg-white rounded-2xl border border-[#E8EDF5] shadow-2xl max-w-6xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="p-5 border-b border-[#EEF2F8] flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#344256]">
                  Compare {selectedPapers.length} Research Papers
                </h2>
                <p className="text-xs text-[#627084]">
                  Side-by-side metadata and retrieved abstract comparison.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                className="p-2 rounded-lg text-[#627084] hover:bg-[#F3F6FD] cursor-pointer"
                aria-label="Close comparison"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-auto">
              <table className="w-full text-xs border-collapse min-w-[700px]">
                <thead>
                  <tr className="border-b border-[#E8EDF5]">
                    <th className="p-3 text-left font-semibold text-[#627084] w-36">Field</th>
                    {selectedPapers.map((p) => (
                      <th key={p.id} className="p-3 text-left font-display text-sm font-semibold text-[#344256] align-top">
                        {p.title}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF2F8]">
                  <tr>
                    <td className="p-3 font-semibold text-[#627084]">Authors</td>
                    {selectedPapers.map((p) => (
                      <td key={p.id} className="p-3 text-[#344256] align-top">
                        {p.authors.join(', ') || 'Not listed'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-[#627084]">Year</td>
                    {selectedPapers.map((p) => (
                      <td key={p.id} className="p-3 font-mono text-[#344256] tabular-nums align-top">
                        {p.year ?? '—'}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-[#627084]">Journal / Venue</td>
                    {selectedPapers.map((p) => (
                      <td key={p.id} className="p-3 text-[#344256] align-top">{p.journal}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-[#627084]">Citations</td>
                    {selectedPapers.map((p) => (
                      <td key={p.id} className="p-3 font-mono text-[#344256] tabular-nums align-top">
                        {p.citedByCount}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-[#627084]">DOI / Link</td>
                    {selectedPapers.map((p) => (
                      <td key={p.id} className="p-3 text-[#3A5BA0] align-top">
                        {p.url ? (
                          <a href={p.url} target="_blank" rel="noopener noreferrer" className="underline">
                            {p.doi || 'Open source'}
                          </a>
                        ) : (
                          p.doi || '—'
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-semibold text-[#627084]">Abstract</td>
                    {selectedPapers.map((p) => (
                      <td key={p.id} className="p-3 text-[#425269] leading-relaxed align-top">
                        {p.abstract}
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

