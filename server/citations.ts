import type { CitationVerificationRecord } from '../src/types.ts';

function cleanDoi(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw
    .trim()
    .replace(/^https?:\/\/(dx\.)?doi\.org\//i, '')
    .replace(/^doi:\s*/i, '')
    .trim();
  if (!/^10\.\d{4,9}\/[-._;()/:A-Z0-9]+$/i.test(trimmed)) return null;
  return trimmed;
}

function normalizeTokens(s: string): Set<string> {
  return new Set(
    s
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 2)
  );
}

function jaccardSimilarity(a: string, b: string): number {
  const sa = normalizeTokens(a);
  const sb = normalizeTokens(b);
  if (sa.size === 0 || sb.size === 0) return 0;
  let inter = 0;
  for (const t of sa) if (sb.has(t)) inter++;
  return inter / (sa.size + sb.size - inter);
}

function formatAuthorIeee(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return fullName.trim();
  const last = parts[parts.length - 1];
  const initials = parts
    .slice(0, -1)
    .map((p) => `${p[0].toUpperCase()}.`)
    .join(' ');
  return `${initials} ${last}`;
}

export function formatIeeeCitation(
  ref: {
    authors: string[];
    title: string;
    journal?: string | null;
    year?: number | null;
    doi?: string | null;
    url?: string | null;
  },
  index?: number
): string {
  const prefix = index !== undefined ? `[${index}] ` : '';
  const authorList = ref.authors.filter(Boolean).map(formatAuthorIeee);
  let authorsStr = 'Anonymous';
  if (authorList.length === 1) authorsStr = authorList[0];
  else if (authorList.length === 2) authorsStr = `${authorList[0]} and ${authorList[1]}`;
  else if (authorList.length >= 3 && authorList.length <= 5) {
    authorsStr = `${authorList.slice(0, -1).join(', ')}, and ${authorList[authorList.length - 1]}`;
  } else if (authorList.length > 5) {
    authorsStr = `${authorList.slice(0, 3).join(', ')} et al.`;
  }

  const journalPart = ref.journal ? ` ${ref.journal},` : '';
  const yearPart = ref.year ? ` ${ref.year}.` : ' n.d.';
  const doiPart = ref.doi ? ` doi: ${ref.doi}.` : ref.url ? ` [Online]. Available: ${ref.url}` : '';
  return `${prefix}${authorsStr}, "${ref.title.replace(/\.+$/, '')},"${journalPart}${yearPart}${doiPart}`.replace(/\s+/g, ' ').trim();
}

interface MatchCandidate {
  title: string;
  authors: string[];
  year: number | null;
  journal: string | null;
  doi: string | null;
  url: string | null;
  source: string;
}

async function lookupCrossRefByDoi(doi: string): Promise<MatchCandidate | null> {
  const resp = await fetch(`https://api.crossref.org/works/${encodeURIComponent(doi)}`, {
    headers: { Accept: 'application/json', 'User-Agent': 'SYNORA-Research-Platform/1.0' },
    signal: AbortSignal.timeout(9000),
  });
  if (!resp.ok) return null;
  const json = (await resp.json()) as {
    message?: {
      title?: string[];
      author?: { given?: string; family?: string }[];
      issued?: { 'date-parts'?: number[][] };
      'container-title'?: string[];
      DOI?: string;
      URL?: string;
    };
  };
  const m = json.message;
  if (!m || !m.title?.[0]) return null;
  return {
    title: m.title[0].replace(/<[^>]+>/g, '').trim(),
    authors: (m.author ?? []).map((a) => [a.given, a.family].filter(Boolean).join(' ').trim()).filter(Boolean).slice(0, 8),
    year: m.issued?.['date-parts']?.[0]?.[0] ?? null,
    journal: m['container-title']?.[0] ?? null,
    doi: m.DOI ?? doi,
    url: m.URL ?? `https://doi.org/${m.DOI ?? doi}`,
    source: 'CrossRef',
  };
}

async function lookupCrossRefByTitle(title: string): Promise<MatchCandidate | null> {
  const resp = await fetch(
    `https://api.crossref.org/works?query.bibliographic=${encodeURIComponent(title.slice(0, 180))}&rows=3&mailto=research@synora.app`,
    {
      headers: { Accept: 'application/json', 'User-Agent': 'SYNORA-Research-Platform/1.0' },
      signal: AbortSignal.timeout(9000),
    }
  );
  if (!resp.ok) return null;
  const json = (await resp.json()) as {
    message?: {
      items?: Array<{
        title?: string[];
        author?: { given?: string; family?: string }[];
        issued?: { 'date-parts'?: number[][] };
        'container-title'?: string[];
        DOI?: string;
        URL?: string;
      }>;
    };
  };
  const items = json.message?.items ?? [];
  let best: { cand: MatchCandidate; sim: number } | null = null;
  for (const m of items) {
    if (!m.title?.[0]) continue;
    const t = m.title[0].replace(/<[^>]+>/g, '').trim();
    const sim = jaccardSimilarity(title, t);
    if (!best || sim > best.sim) {
      best = {
        sim,
        cand: {
          title: t,
          authors: (m.author ?? []).map((a) => [a.given, a.family].filter(Boolean).join(' ').trim()).filter(Boolean).slice(0, 8),
          year: m.issued?.['date-parts']?.[0]?.[0] ?? null,
          journal: m['container-title']?.[0] ?? null,
          doi: m.DOI ?? null,
          url: m.URL ?? (m.DOI ? `https://doi.org/${m.DOI}` : null),
          source: 'CrossRef',
        },
      };
    }
  }
  return best && best.sim >= 0.45 ? best.cand : null;
}

async function lookupOpenAlex(title: string, doi: string | null): Promise<MatchCandidate | null> {
  const endpoint = doi
    ? `https://api.openalex.org/works/https://doi.org/${encodeURIComponent(doi)}`
    : `https://api.openalex.org/works?search=${encodeURIComponent(title.slice(0, 140))}&per-page=3&mailto=research@synora.app`;
  const resp = await fetch(endpoint, {
    headers: { Accept: 'application/json', 'User-Agent': 'SYNORA-Research-Platform/1.0' },
    signal: AbortSignal.timeout(9000),
  });
  if (!resp.ok) return null;
  const data = (await resp.json()) as Record<string, unknown>;
  const works: Record<string, unknown>[] = doi
    ? [data]
    : Array.isArray(data.results)
    ? (data.results as Record<string, unknown>[])
    : [];
  let best: { cand: MatchCandidate; sim: number } | null = null;
  for (const w of works) {
    if (!w.title) continue;
    const t = String(w.title).trim();
    const sim = doi ? 1 : jaccardSimilarity(title, t);
    const dClean = w.doi ? String(w.doi).replace(/^https?:\/\/doi\.org\//i, '') : null;
    const authorships = Array.isArray(w.authorships) ? (w.authorships as { author?: { display_name?: string } }[]) : [];
    const primaryLoc = w.primary_location as { landing_page_url?: string; source?: { display_name?: string } } | undefined;
    if (!best || sim > best.sim) {
      best = {
        sim,
        cand: {
          title: t,
          authors: authorships.map((a) => a.author?.display_name ?? '').filter(Boolean).slice(0, 8),
          year: typeof w.publication_year === 'number' ? w.publication_year : null,
          journal: primaryLoc?.source?.display_name ?? null,
          doi: dClean,
          url: primaryLoc?.landing_page_url ?? (dClean ? `https://doi.org/${dClean}` : (w.id as string) ?? null),
          source: 'OpenAlex',
        },
      };
    }
  }
  return best && (doi || best.sim >= 0.45) ? best.cand : null;
}

export async function verifyAcademicCitation(input: {
  projectId: string | null;
  paperId?: string | null;
  title: string;
  authors?: string;
  year?: number | null;
  doi?: string | null;
  journal?: string;
}): Promise<Omit<CitationVerificationRecord, 'id' | 'checkedAt'>> {
  const cleanTitle = input.title.trim();
  const doi = cleanDoi(input.doi);
  const inputAuthors = (input.authors ?? '').trim();
  const inputJournal = (input.journal ?? '').trim();
  const issues: string[] = [];

  if (input.doi && !doi) {
    issues.push(`The supplied DOI ("${input.doi}") does not match standard DOI syntax (expected format: 10.xxxx/...).`);
  }

  let match: MatchCandidate | null = null;
  let sourceChecked = 'CrossRef / OpenAlex';

  try {
    if (doi) {
      match = await lookupCrossRefByDoi(doi);
      if (!match) match = await lookupOpenAlex(cleanTitle, doi);
      if (!match) {
        issues.push(`DOI "${doi}" could not be resolved in CrossRef or OpenAlex.`);
      }
    }
    if (!match && cleanTitle) {
      match = await lookupCrossRefByTitle(cleanTitle);
      if (!match) match = await lookupOpenAlex(cleanTitle, null);
    }
  } catch (err) {
    issues.push(`Academic registry lookup encountered a network error: ${err instanceof Error ? err.message : 'unavailable'}.`);
  }

  if (!match) {
    if (!inputAuthors) issues.push('Missing author information.');
    if (!input.year) issues.push('Missing publication year.');
    if (!doi) issues.push('No valid DOI provided.');
    const fallbackAuthors = inputAuthors
      ? inputAuthors.split(/,|;|\band\b/i).map((s) => s.trim()).filter(Boolean)
      : [];
    return {
      projectId: input.projectId,
      paperId: input.paperId ?? null,
      inputTitle: cleanTitle,
      inputAuthors,
      inputYear: input.year ?? null,
      inputDoi: input.doi ?? null,
      inputJournal,
      status: 'unverified',
      confidenceScore: 0,
      sourceChecked,
      matchedTitle: null,
      matchedAuthors: [],
      matchedYear: null,
      matchedJournal: null,
      matchedDoi: null,
      matchedUrl: null,
      issues: issues.length > 0 ? issues : ['No matching record was found in CrossRef or OpenAlex.'],
      ieeeCitation: formatIeeeCitation({
        authors: fallbackAuthors,
        title: cleanTitle || 'Untitled Reference',
        journal: inputJournal || undefined,
        year: input.year ?? undefined,
        doi: doi ?? undefined,
      }),
    };
  }

  sourceChecked = match.source;
  const titleSim = cleanTitle ? jaccardSimilarity(cleanTitle, match.title) : 1;
  if (cleanTitle && titleSim < 0.72) {
    issues.push(`Title differs partially from registry record (similarity ${Math.round(titleSim * 100)}%).`);
  }

  let authorMatched = true;
  if (inputAuthors) {
    const inputLower = inputAuthors.toLowerCase();
    const firstMatchLast = match.authors[0]?.split(/\s+/).pop()?.toLowerCase() ?? '';
    authorMatched = firstMatchLast ? inputLower.includes(firstMatchLast) : true;
    if (!authorMatched) {
      issues.push(`Author list does not appear to match the primary registry author (${match.authors[0]}).`);
    }
  } else {
    issues.push('Author list was not provided in input (filled from registry metadata).');
  }

  if (input.year && match.year && Math.abs(input.year - match.year) > 0) {
    issues.push(`Publication year mismatch: supplied ${input.year}, registry lists ${match.year}.`);
  } else if (!input.year && match.year) {
    issues.push(`Publication year missing in input (registry lists ${match.year}).`);
  }

  if (!match.doi) {
    issues.push('No DOI is registered for this record in the checked source.');
  }

  const doiConfirmed = Boolean(doi && match.doi && doi.toLowerCase() === match.doi.toLowerCase());
  const confidence = Math.round(
    Math.min(1, (doiConfirmed ? 0.5 : 0.2) + titleSim * 0.4 + (authorMatched ? 0.1 : 0)) * 100
  );

  let status: CitationVerificationRecord['status'] = 'unverified';
  if ((doiConfirmed && titleSim >= 0.5) || (titleSim >= 0.85 && authorMatched && (!input.year || !match.year || input.year === match.year))) {
    status = 'verified';
  } else if (titleSim >= 0.55 || doiConfirmed) {
    status = 'partial';
  }

  return {
    projectId: input.projectId,
    paperId: input.paperId ?? null,
    inputTitle: cleanTitle || match.title,
    inputAuthors: inputAuthors || match.authors.join(', '),
    inputYear: input.year ?? match.year,
    inputDoi: input.doi ?? match.doi,
    inputJournal: inputJournal || match.journal || '',
    status,
    confidenceScore: confidence,
    sourceChecked,
    matchedTitle: match.title,
    matchedAuthors: match.authors,
    matchedYear: match.year,
    matchedJournal: match.journal,
    matchedDoi: match.doi,
    matchedUrl: match.url,
    issues,
    ieeeCitation: formatIeeeCitation({
      authors: match.authors.length > 0 ? match.authors : inputAuthors.split(',').map((s) => s.trim()).filter(Boolean),
      title: match.title,
      journal: match.journal,
      year: match.year,
      doi: match.doi,
      url: match.url,
    }),
  };
}
