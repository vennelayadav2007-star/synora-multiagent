export type AgentId =
  | 'lead'
  | 'literature'
  | 'data'
  | 'hypothesis'
  | 'experiment'
  | 'critic'
  | 'report';

export type AgentStatus =
  | 'waiting'
  | 'working'
  | 'completed'
  | 'needs_review'
  | 'failed';

export type ProjectStatus =
  | 'draft'
  | 'running'
  | 'completed'
  | 'needs_review'
  | 'failed';

export interface AgentMeta {
  id: AgentId;
  name: string;
  role: string;
  shortDescription: string;
  responsibilities: string[];
  accentBg: string;
  accentText: string;
  borderTint: string;
}

export const AGENT_ROSTER: AgentMeta[] = [
  {
    id: 'lead',
    name: 'Research Lead Agent',
    role: 'Research Team Manager',
    shortDescription: 'Organizes the research work and guides the AI team.',
    responsibilities: [
      'Understand your research question',
      'Plan the step-by-step workflow',
      'Assign clear tasks to every agent',
      'Coordinate shared research findings',
    ],
    accentBg: '#E8F0FF',
    accentText: '#3A5BA0',
    borderTint: '#D2E0FC',
  },
  {
    id: 'literature',
    name: 'Literature Agent',
    role: 'Scientific Paper Researcher',
    shortDescription: 'Finds useful scientific papers related to your question.',
    responsibilities: [
      'Search OpenAlex and CrossRef databases',
      'Retrieve real titles, authors, and DOIs',
      'Summarize important published findings',
      'Identify open research gaps',
    ],
    accentBg: '#EEE9FF',
    accentText: '#5B4A9E',
    borderTint: '#DCD3FB',
  },
  {
    id: 'data',
    name: 'Data Agent',
    role: 'Data Analyst',
    shortDescription: 'Checks your data and finds useful information.',
    responsibilities: [
      'Read uploaded CSV and Excel files',
      'Inspect rows, columns, and missing values',
      'Calculate descriptive statistics',
      'Prepare clean variables for testing',
    ],
    accentBg: '#DDF5ED',
    accentText: '#2A7A6B',
    borderTint: '#BCE8DA',
  },
  {
    id: 'hypothesis',
    name: 'Hypothesis Agent',
    role: 'Research Idea Generator',
    shortDescription: 'Suggests research ideas that can be tested.',
    responsibilities: [
      'Combine literature and dataset signals',
      'Draft testable null and alternative hypotheses',
      'Explain the reasoning behind each idea',
      'Suggest appropriate statistical tests',
    ],
    accentBg: '#FFF0E3',
    accentText: '#9A5420',
    borderTint: '#F5D9C0',
  },
  {
    id: 'experiment',
    name: 'Experiment Agent',
    role: 'Statistical Researcher',
    shortDescription: 'Runs statistical tests and studies the results.',
    responsibilities: [
      'Run Pearson correlation analysis',
      'Perform OLS linear regression',
      'Compute p-values and 95% confidence intervals',
      'Explain test outputs in plain language',
    ],
    accentBg: '#E8F0FF',
    accentText: '#3A5BA0',
    borderTint: '#D2E0FC',
  },
  {
    id: 'critic',
    name: 'Critic Agent',
    role: 'Research Quality Checker',
    shortDescription: 'Checks the research and identifies possible mistakes.',
    responsibilities: [
      'Review methodology and assumptions',
      'Check sample size and statistical limits',
      'Verify literature alignment',
      'Trigger a revision pass when needed',
    ],
    accentBg: '#FFF0E3',
    accentText: '#9A5420',
    borderTint: '#F5D9C0',
  },
  {
    id: 'report',
    name: 'Report Agent',
    role: 'Research Report Writer',
    shortDescription: 'Combines all research findings into a final report.',
    responsibilities: [
      'Organize all 14 academic report sections',
      'Include real statistics and real references',
      'Highlight limitations clearly',
      'Export to editable DOCX and PDF',
    ],
    accentBg: '#DDF5ED',
    accentText: '#2A7A6B',
    borderTint: '#BCE8DA',
  },
];

export interface ResearchProject {
  id: string;
  title: string;
  question: string;
  description: string;
  field: string;
  objectives: string;
  workflowMode: 'full' | 'literature_only';
  status: ProjectStatus;
  progress: number;
  currentStage: string;
  activeAgent: AgentId | null;
  revisionCount: number;
  datasetId: string | null;
  createdAt: string;
  updatedAt: string;
  hasDataset?: boolean;
  paperCount?: number;
  hasReport?: boolean;
  datasetName?: string | null;
}

export interface DatasetMetadata {
  id: string;
  projectId: string | null;
  filename: string;
  originalName: string;
  fileType: string;
  sizeBytes: number;
  rowCount: number;
  columnCount: number;
  columns: ColumnSummary[];
  missingTotal: number;
  previewRows: Record<string, string | number | null>[];
  createdAt: string;
  isSample?: boolean;
}

export interface ColumnSummary {
  name: string;
  type: 'numeric' | 'categorical' | 'empty';
  nonNullCount: number;
  missingCount: number;
  uniqueCount: number;
  outlierCount?: number;
  mean?: number | null;
  median?: number | null;
  stdDev?: number | null;
  min?: number | null;
  max?: number | null;
  q1?: number | null;
  q3?: number | null;
  skewness?: number | null;
}

export interface PreprocessingSuggestion {
  severity: 'info' | 'warning' | 'action';
  column: string;
  issue: string;
  recommendation: string;
}

export interface HypothesisTestResult {
  testType: 'welch_t' | 'one_sample_t' | 'correlation_t';
  title: string;
  variable: string;
  groupColumn?: string;
  groupA?: { label: string; n: number; mean: number; stdDev: number };
  groupB?: { label: string; n: number; mean: number; stdDev: number };
  statistic: number;
  df: number;
  pValue: number;
  ciLower: number;
  ciUpper: number;
  alpha: number;
  significant: boolean;
  plainConclusion: string;
}

export interface CorrelationPair {
  x: string;
  y: string;
  r: number;
  pValue: number;
  n: number;
  strength: 'Strong' | 'Moderate' | 'Weak' | 'Negligible';
  direction: 'Positive' | 'Negative' | 'None';
  significant: boolean;
}

export interface RegressionCoefficient {
  term: string;
  estimate: number;
  stdError: number;
  tStat: number;
  pValue: number;
  ciLower: number;
  ciUpper: number;
  significant: boolean;
}

export interface RegressionResult {
  target: string;
  predictors: string[];
  n: number;
  rSquared: number;
  adjRSquared: number;
  fStat: number;
  fPValue: number;
  rmse: number;
  intercept: number;
  coefficients: RegressionCoefficient[];
  scatterPoints: { x: number; y: number; predicted: number; residual: number }[];
  xAxisLabel: string;
  plainExplanation: string;
  assumptionsNote: string;
}

export interface StatsAnalysisResult {
  datasetId: string;
  rowCount: number;
  columnCount: number;
  missingTotal: number;
  duplicateCount?: number;
  outlierTotal?: number;
  cleanedRows: number;
  numericColumns: string[];
  categoricalColumns: string[];
  descriptives: ColumnSummary[];
  correlationMatrix: { labels: string[]; values: number[][] };
  topCorrelations: CorrelationPair[];
  regression: RegressionResult | null;
  distributions: { column: string; bins: { label: string; count: number }[] }[];
  preprocessingSuggestions?: PreprocessingSuggestion[];
  autoTrends?: string[];
  aiExplanation?: string | null;
  computedAt: string;
}

export interface ScientificPaper {
  id: string;
  projectId: string;
  title: string;
  authors: string[];
  year: number | null;
  journal: string;
  abstract: string;
  source: string;
  doi: string | null;
  url: string | null;
  citedByCount: number;
  relevanceScore: number;
  aiSummary: string;
  evidenceType: 'retrieved';
  verificationStatus?: 'verified' | 'partial' | 'unverified';
}

export interface LiteratureSynthesis {
  projectId: string;
  overview: string;
  trends: string[];
  keyFindings: string[];
  agreements: string[];
  contradictions: string[];
  researchGaps: string[];
  recommendedDirections: string[];
  paperCount: number;
  providerUsed: string;
  createdAt: string;
}

export interface CitationVerificationRecord {
  id: string;
  projectId: string | null;
  paperId: string | null;
  inputTitle: string;
  inputAuthors: string;
  inputYear: number | null;
  inputDoi: string | null;
  inputJournal: string;
  status: 'verified' | 'partial' | 'unverified';
  confidenceScore: number;
  sourceChecked: string;
  matchedTitle: string | null;
  matchedAuthors: string[];
  matchedYear: number | null;
  matchedJournal: string | null;
  matchedDoi: string | null;
  matchedUrl: string | null;
  issues: string[];
  ieeeCitation: string;
  checkedAt: string;
}

export interface ResearchMethodology {
  id: string;
  projectId: string | null;
  topic: string;
  problemStatement: string;
  researchQuestion: string;
  field: string;
  objectives: string[];
  hypotheses: { type: string; statement: string; testApproach: string }[];
  recommendedMethod: string;
  methodJustification: string;
  experimentalDesign: {
    designType: string;
    independentVariables: string[];
    dependentVariables: string[];
    controlVariables: string[];
    samplingStrategy: string;
    sampleSizeGuidance: string;
  };
  dataSourcesAndCollection: string[];
  statisticalTechniques: { technique: string; purpose: string; whySuitable: string }[];
  workflowSteps: { step: number; title: string; description: string; expectedOutput: string }[];
  validityAndReliability: string[];
  ethicsAndLimitations: string[];
  providerUsed: string;
  createdAt: string;
  updatedAt: string;
}

export interface IeeePaperSections {
  title: string;
  abstract: string;
  keywords: string;
  introduction: string;
  problemStatement: string;
  literatureReview: string;
  researchObjectives: string;
  researchMethodology: string;
  experimentalSetup: string;
  resultsAndDiscussion: string;
  conclusion: string;
  futureScope: string;
  references: string;
}

export interface IeeePaper {
  id: string;
  projectId: string;
  title: string;
  authorsLine: string;
  affiliation: string;
  sections: IeeePaperSections;
  citationCount: number;
  verifiedCitationCount: number;
  providerUsed: string;
  createdAt: string;
  updatedAt: string;
}

export interface AgentRun {
  id: string;
  projectId: string;
  agentId: AgentId;
  status: AgentStatus;
  attempt: number;
  summary: string;
  outputJson: Record<string, unknown> | null;
  errorMessage: string | null;
  startedAt: string | null;
  completedAt: string | null;
  providerUsed: string;
}

export interface AgentHistoryEntry {
  id: string;
  projectId: string;
  agentId: AgentId;
  status: AgentStatus;
  attempt: number;
  durationMs: number | null;
  providerUsed: string;
  summary: string;
  errorMessage: string | null;
  startedAt: string;
  completedAt: string;
}

export interface ExperimentRecord {
  id: string;
  projectId: string;
  name: string;
  experimentType: 'ols_regression' | 'hypothesis_test' | 'correlation_scan';
  datasetId: string | null;
  datasetName: string | null;
  datasetChecksum: string | null;
  preprocessingNotes: string;
  config: Record<string, unknown>;
  metrics: Record<string, number | string | boolean | null>;
  methodologyNote: string;
  notes: string;
  createdAt: string;
}

export interface ResearchReportSections {
  title: string;
  abstract: string;
  introduction: string;
  literatureReview: string;
  objectives: string;
  hypothesis: string;
  methodology: string;
  datasetDescription: string;
  statisticalAnalysis: string;
  experimentalResults: string;
  discussion: string;
  limitations: string;
  conclusion: string;
  references: string;
}

export interface ResearchReport {
  id: string;
  projectId: string;
  title: string;
  sections: ResearchReportSections;
  updatedAt: string;
  createdAt: string;
  providerUsed: string;
}

export interface ActivityEvent {
  id: string;
  projectId: string | null;
  agentId: AgentId | null;
  level: 'info' | 'success' | 'warning' | 'error';
  message: string;
  createdAt: string;
}

export interface UserSettings {
  researcherName: string;
  researcherRole: string;
  institution: string;
  defaultField: string;
  preferredLanguageLevel: 'simple' | 'standard' | 'advanced';
  autoCriticRevision: boolean;
  includeSampleOption: boolean;
  sidebarCollapsed: boolean;
}

export interface ProjectDetailResponse {
  project: ResearchProject;
  dataset: DatasetMetadata | null;
  stats: StatsAnalysisResult | null;
  agentRuns: AgentRun[];
  agentHistory?: AgentHistoryEntry[];
  papers: ScientificPaper[];
  literatureSynthesis?: LiteratureSynthesis | null;
  citations?: CitationVerificationRecord[];
  methodology?: ResearchMethodology | null;
  experiments?: ExperimentRecord[];
  report: ResearchReport | null;
  ieeePaper?: IeeePaper | null;
  activities: ActivityEvent[];
}

export interface DashboardSummary {
  totalProjects: number;
  activeProjects: number;
  completedProjects: number;
  activeAgentsCount: number;
  reportsGenerated: number;
  totalPapersSaved: number;
  verifiedCitationsCount: number;
  experimentsCount: number;
  methodologiesCount: number;
  datasetsCount: number;
  recentProjects: ResearchProject[];
  ongoingProjects: ResearchProject[];
  recentExperiments: (ExperimentRecord & { projectTitle: string })[];
  recentActivities: ActivityEvent[];
  projectsByField: { field: string; count: number }[];
  statusBreakdown: { name: string; value: number; color: string }[];
  geminiConfigured: boolean;
}

