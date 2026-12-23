import { makeId } from './db.ts';
import type { ScientificPaper } from '../src/types.ts';

function reconstructAbstract(invertedIndex: Record<string, number[]> | null | undefined): string {
  if (!invertedIndex || typeof invertedIndex !== 'object') return '';
  const pairs: [number, string][] = [];
  for (const [word, positions] of Object.entries(invertedIndex)) {
    if (!Array.isArray(positions)) continue;
    for (const pos of positions) {
      pairs.push([pos, word]);
    }
  }
  pairs.sort((a, b) => a[0] - b[0]);
  return pairs.map((p) => p[1]).join(' ').slice(0, 900);
}

function cleanQuery(raw: string): string {
  return raw
    .replace(/[^\w\s-]/g, ' ')
    .replace(/\b(does|do|how|what|why|when|is|are|the|a|an|of|to|in|on|for|with|and|or|affect|impact|between)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140);
}

async function fetchOpenAlex(query: string, limit: number): Promise<Omit<ScientificPaper, 'projectId' | 'aiSummary'>[]> {
  const url = `https://api.openalex.org/works?search=${encodeURIComponent(query)}&per-page=${limit}&sort=relevance_score:desc&mailto=research@synora.app`;
  const resp = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'SYNORA-Research-Platform/1.0' },
    signal: AbortSignal.timeout(10000),
  });
  if (!resp.ok) {
    throw new Error(`OpenAlex responded with status ${resp.status}`);
  }
  const data = (await resp.json()) as {
    results?: Array<{
      id?: string;
      title?: string;
      publication_year?: number;
      cited_by_count?: number;
      relevance_score?: number;
      doi?: string;
      authorships?: Array<{ author?: { display_name?: string } }>;
      primary_location?: {
        landing_page_url?: string;
        source?: { display_name?: string };
      };
      abstract_inverted_index?: Record<string, number[]>;
    }>;
  };

  return (data.results ?? [])
    .filter((w) => Boolean(w.title))
    .map((w, idx) => {
      const doiClean = w.doi ? w.doi.replace(/^https?:\/\/doi\.org\//i, '') : null;
      const landingUrl =
        w.primary_location?.landing_page_url ||
        (doiClean ? `https://doi.org/${doiClean}` : w.id || null);
      return {
        id: makeId('pap'),
        title: String(w.title).trim(),
        authors: (w.authorships ?? [])
          .map((a) => a.author?.display_name)
          .filter((n): n is string => Boolean(n))
          .slice(0, 6),
        year: typeof w.publication_year === 'number' ? w.publication_year : null,
        journal: w.primary_location?.source?.display_name || 'Scientific Publication',
        abstract: reconstructAbstract(w.abstract_inverted_index) || 'No public abstract was provided by the publisher for this paper.',
        source: 'OpenAlex',
        doi: doiClean,
        url: landingUrl,
        citedByCount: Number(w.cited_by_count ?? 0),
        relevanceScore: Math.round((w.relevance_score ?? (limit - idx) * 10) * 10) / 10,
        evidenceType: 'retrieved' as const,
      };
    });
}

async function fetchCrossRef(query: string, limit: number): Promise<Omit<ScientificPaper, 'projectId' | 'aiSummary'>[]> {
  const url = `https://api.crossref.org/works?query=${encodeURIComponent(query)}&rows=${limit}&mailto=research@synora.app`;
  const resp = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'SYNORA-Research-Platform/1.0' },
    signal: AbortSignal.timeout(10000),
  });
  if (!resp.ok) {
    throw new Error(`CrossRef responded with status ${resp.status}`);
  }
  const data = (await resp.json()) as {
    message?: {
      items?: Array<{
        title?: string[];
        author?: Array<{ given?: string; family?: string }>;
        issued?: { 'date-parts'?: number[][] };
        'container-title'?: string[];
        abstract?: string;
        DOI?: string;
        URL?: string;
        'is-referenced-by-count'?: number;
      }>;
    };
  };

  return (data.message?.items ?? [])
    .filter((item) => item.title && item.title[0])
    .map((item, idx) => {
      const stripXml = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const authors = (item.author ?? [])
        .map((a) => [a.given, a.family].filter(Boolean).join(' ').trim())
        .filter(Boolean)
        .slice(0, 6);
      return {
        id: makeId('pap'),
        title: stripXml(item.title![0]),
        authors,
        year: item.issued?.['date-parts']?.[0]?.[0] ?? null,
        journal: item['container-title']?.[0] || 'Peer-Reviewed Journal',
        abstract: item.abstract ? stripXml(item.abstract).slice(0, 900) : 'No abstract provided via CrossRef.',
        source: 'CrossRef',
        doi: item.DOI ?? null,
        url: item.URL ?? (item.DOI ? `https://doi.org/${item.DOI}` : null),
        citedByCount: Number(item['is-referenced-by-count'] ?? 0),
        relevanceScore: Math.round((limit - idx) * 10) / 10,
        evidenceType: 'retrieved' as const,
      };
    });
}

export async function searchScientificPapers(
  researchQuestion: string,
  limit = 6
): Promise<{ papers: Omit<ScientificPaper, 'projectId' | 'aiSummary'>[]; sourceUsed: string; warning?: string }> {
  const query = cleanQuery(researchQuestion) || researchQuestion.trim().slice(0, 120);
  try {
    const openAlex = await fetchOpenAlex(query, limit);
    if (openAlex.length > 0) {
      return { papers: openAlex, sourceUsed: 'OpenAlex' };
    }
  } catch {
    // Fall through to CrossRef
  }

  try {
    const crossRef = await fetchCrossRef(query, limit);
    if (crossRef.length > 0) {
      return { papers: crossRef, sourceUsed: 'CrossRef' };
    }
  } catch (err) {
    return {
      papers: [],
      sourceUsed: 'unavailable',
      warning: `Could not reach OpenAlex or CrossRef right now (${err instanceof Error ? err.message : 'network error'}). No papers were fabricated.`,
    };
  }

  return {
    papers: [],
    sourceUsed: 'OpenAlex',
    warning: 'No matching papers were returned for this query. Try broadening the research question.',
  };
}
