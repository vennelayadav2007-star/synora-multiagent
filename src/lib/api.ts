import type {
  AgentId,
  CitationVerificationRecord,
  DashboardSummary,
  DatasetMetadata,
  ExperimentRecord,
  HypothesisTestResult,
  IeeePaper,
  IeeePaperSections,
  LiteratureSynthesis,
  ProjectDetailResponse,
  ResearchMethodology,
  ResearchProject,
  ResearchReport,
  ResearchReportSections,
  ScientificPaper,
  StatsAnalysisResult,
  UserSettings,
} from '../types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: options?.body instanceof FormData ? undefined : { 'Content-Type': 'application/json' },
    ...options,
  });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed with status ${res.status}`;
    throw new Error(errMsg);
  }
  return data as T;
}

export const api = {
  getHealth: () => request<{ ok: boolean; geminiConfigured: boolean }>('/api/health'),
  getDashboard: () => request<DashboardSummary>('/api/dashboard'),
  getSettings: () => request<UserSettings>('/api/settings'),
  saveSettings: (patch: Partial<UserSettings>) =>
    request<UserSettings>('/api/settings', { method: 'PUT', body: JSON.stringify(patch) }),

  listProjects: () => request<ResearchProject[]>('/api/projects'),
  createProject: (body: {
    title: string;
    question: string;
    description?: string;
    field?: string;
    objectives?: string;
    workflowMode?: 'full' | 'literature_only';
    datasetId?: string | null;
  }) => request<ResearchProject>('/api/projects', { method: 'POST', body: JSON.stringify(body) }),
  getProjectDetail: (id: string) => request<ProjectDetailResponse>(`/api/projects/${id}`),
  deleteProject: (id: string) => request<{ ok: boolean }>(`/api/projects/${id}`, { method: 'DELETE' }),
  startResearch: (id: string) =>
    request<{ ok: boolean; started?: boolean; alreadyRunning?: boolean }>(`/api/projects/${id}/run`, { method: 'POST' }),
  retryAgent: (projectId: string, agentId: AgentId) =>
    request<{ ok: boolean }>(`/api/projects/${projectId}/agents/${agentId}/retry`, { method: 'POST' }),

  uploadDataset: (file: File, projectId?: string) => {
    const form = new FormData();
    form.append('file', file);
    if (projectId) form.append('projectId', projectId);
    return request<DatasetMetadata>('/api/datasets/upload', { method: 'POST', body: form });
  },
  loadSampleDataset: (projectId?: string) =>
    request<DatasetMetadata>('/api/datasets/sample', { method: 'POST', body: JSON.stringify({ projectId }) }),

  runRegression: (projectId: string, target: string, predictors: string[]) =>
    request<StatsAnalysisResult>(`/api/projects/${projectId}/regression`, {
      method: 'POST',
      body: JSON.stringify({ target, predictors }),
    }),
  runHypothesisTest: (
    projectId: string,
    body: {
      testType: 'welch_t' | 'one_sample_t' | 'correlation_t';
      variable: string;
      secondVariable?: string;
      groupColumn?: string;
      hypothesizedMean?: number;
      alpha?: number;
    }
  ) =>
    request<HypothesisTestResult>(`/api/projects/${projectId}/hypothesis-test`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  explainDataAnalysis: (projectId: string) =>
    request<{ explanation: string; providerUsed: string }>(`/api/projects/${projectId}/data/explain`, {
      method: 'POST',
    }),
  listExperiments: (projectId: string) => request<ExperimentRecord[]>(`/api/projects/${projectId}/experiments`),
  deleteExperiment: (expId: string) => request<{ ok: boolean }>(`/api/experiments/${expId}`, { method: 'DELETE' }),

  listAllPapers: () => request<(ScientificPaper & { projectTitle: string })[]>('/api/papers'),
  searchPapers: (query: string) =>
    request<{ papers: Omit<ScientificPaper, 'projectId' | 'aiSummary'>[]; sourceUsed: string; warning?: string }>(
      '/api/papers/search',
      { method: 'POST', body: JSON.stringify({ query }) }
    ),
  synthesizeLiterature: (body: {
    projectId?: string | null;
    query?: string;
    papers?: { title: string; authors?: string[]; year?: number | null; journal?: string; abstract?: string; citedByCount?: number }[];
  }) => request<LiteratureSynthesis>('/api/literature/synthesize', { method: 'POST', body: JSON.stringify(body) }),

  listCitations: (projectId?: string | null) =>
    request<CitationVerificationRecord[]>(projectId ? `/api/citations?projectId=${encodeURIComponent(projectId)}` : '/api/citations'),
  verifyCitation: (body: {
    projectId?: string | null;
    paperId?: string | null;
    title: string;
    authors?: string;
    year?: number | null;
    doi?: string | null;
    journal?: string;
  }) => request<CitationVerificationRecord>('/api/citations/verify', { method: 'POST', body: JSON.stringify(body) }),
  verifyAllProjectCitations: (projectId: string) =>
    request<CitationVerificationRecord[]>(`/api/projects/${projectId}/citations/verify-all`, { method: 'POST' }),

  listMethodologies: () => request<ResearchMethodology[]>('/api/methodologies'),
  generateMethodology: (body: {
    projectId?: string | null;
    topic?: string;
    problemStatement?: string;
    researchQuestion: string;
    field?: string;
  }) => request<ResearchMethodology>('/api/methodology/generate', { method: 'POST', body: JSON.stringify(body) }),
  saveMethodology: (projectId: string, methodology: ResearchMethodology) =>
    request<ResearchMethodology>(`/api/projects/${projectId}/methodology`, {
      method: 'PUT',
      body: JSON.stringify(methodology),
    }),

  listReports: () => request<(ResearchReport & { projectTitle: string; projectField: string })[]>('/api/reports'),
  saveReport: (projectId: string, title: string, sections: ResearchReportSections) =>
    request<ResearchReport>(`/api/projects/${projectId}/report`, {
      method: 'PUT',
      body: JSON.stringify({ title, sections }),
    }),
  generateIeeePaper: (projectId: string, body?: { authorsLine?: string; affiliation?: string }) =>
    request<IeeePaper>(`/api/projects/${projectId}/ieee-paper/generate`, {
      method: 'POST',
      body: JSON.stringify(body ?? {}),
    }),
  saveIeeePaper: (
    projectId: string,
    body: {
      title: string;
      authorsLine: string;
      affiliation: string;
      sections: IeeePaperSections;
      citationCount: number;
      verifiedCitationCount: number;
    }
  ) =>
    request<IeeePaper>(`/api/projects/${projectId}/ieee-paper`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
};

