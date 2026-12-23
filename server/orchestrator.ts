import { EventEmitter } from 'node:events';
import {
  getDataset,
  getProjectRow,
  getSettings,
  logActivity,
  logAgentHistory,
  nowIso,
  recordExperiment,
  replacePapers,
  saveReport,
  saveStatsResult,
  updateProjectState,
  upsertAgentRun,
  getPapers,
  getStatsResult,
  getAgentRuns,
} from './db.ts';
import { runStructuredAgentCall } from './ai.ts';
import { searchScientificPapers } from './literature.ts';
import { analyzeDataset, computeRowsChecksum, runOlsRegression } from './stats.ts';
import type {
  ActivityEvent,
  AgentId,
  AgentStatus,
  ResearchReportSections,
  ScientificPaper,
  StatsAnalysisResult,
} from '../src/types.ts';

export interface LiveStreamPayload {
  type: 'state' | 'agent' | 'activity' | 'done' | 'error';
  projectId: string;
  progress?: number;
  currentStage?: string;
  activeAgent?: AgentId | null;
  agentId?: AgentId;
  agentStatus?: AgentStatus;
  summary?: string;
  activity?: ActivityEvent;
  error?: string;
  status?: string;
  revisionCount?: number;
  timestamp: string;
}

const emitter = new EventEmitter();
emitter.setMaxListeners(50);

const activeRuns = new Set<string>();

export function subscribeToProject(projectId: string, listener: (payload: LiveStreamPayload) => void): () => void {
  const channel = `project:${projectId}`;
  emitter.on(channel, listener);
  return () => {
    emitter.off(channel, listener);
  };
}

function emit(payload: Omit<LiveStreamPayload, 'timestamp'>) {
  emitter.emit(`project:${payload.projectId}`, { ...payload, timestamp: nowIso() });
}

function pushActivity(projectId: string, agentId: AgentId | null, level: ActivityEvent['level'], message: string) {
  const act = logActivity(projectId, agentId, level, message);
  emit({ type: 'activity', projectId, activity: act });
}

function recordAgentHistory(params: {
  projectId: string;
  agentId: AgentId;
  status: AgentStatus;
  attempt: number;
  startedAt: string;
  providerUsed: string;
  summary: string;
  errorMessage?: string | null;
}) {
  const completedAt = nowIso();
  const durationMs = Math.max(0, new Date(completedAt).getTime() - new Date(params.startedAt).getTime());
  logAgentHistory({
    projectId: params.projectId,
    agentId: params.agentId,
    status: params.status,
    attempt: params.attempt,
    durationMs,
    providerUsed: params.providerUsed,
    summary: params.summary,
    errorMessage: params.errorMessage ?? null,
    startedAt: params.startedAt,
    completedAt,
  });
}

export function isProjectRunning(projectId: string): boolean {
  return activeRuns.has(projectId);
}

interface SharedResearchState {
  projectId: string;
  title: string;
  question: string;
  description: string;
  field: string;
  objectives: string;
  workflowMode: 'full' | 'literature_only';
  languageLevel: 'simple' | 'standard' | 'advanced';
  leadPlan: Record<string, unknown> | null;
  papers: ScientificPaper[];
  literatureSummary: Record<string, unknown> | null;
  stats: StatsAnalysisResult | null;
  dataSummary: Record<string, unknown> | null;
  hypotheses: Record<string, unknown> | null;
  experimentResult: Record<string, unknown> | null;
  criticReview: Record<string, unknown> | null;
  revisionCount: number;
}

function languageTone(level: SharedResearchState['languageLevel']): string {
  if (level === 'simple') {
    return 'Write in clear, warm, plain English that a curious college student can easily understand. Briefly explain technical terms when used.';
  }
  if (level === 'advanced') {
    return 'Write with crisp academic precision suitable for a peer-reviewed scientific manuscript, while keeping every claim strictly grounded in the provided data.';
  }
  return 'Write in clear, friendly academic English accessible to students and researchers alike.';
}

export async function startResearchWorkflow(projectId: string): Promise<void> {
  if (activeRuns.has(projectId)) {
    return;
  }

  const project = getProjectRow(projectId);
  if (!project) {
    throw new Error('Project not found.');
  }

  activeRuns.add(projectId);
  const settings = getSettings();
  const languageNote = languageTone(settings.preferredLanguageLevel);

  // Reset all 7 agent runs
  const allAgents: AgentId[] = ['lead', 'literature', 'data', 'hypothesis', 'experiment', 'critic', 'report'];
  for (const ag of allAgents) {
    upsertAgentRun({
      projectId,
      agentId: ag,
      status: 'waiting',
      attempt: 0,
      summary: '',
      outputJson: null,
      errorMessage: null,
      startedAt: null,
      completedAt: null,
      providerUsed: 'pending',
    });
  }

  const state: SharedResearchState = {
    projectId,
    title: project.title,
    question: project.question,
    description: project.description,
    field: project.field,
    objectives: project.objectives,
    workflowMode: project.workflowMode,
    languageLevel: settings.preferredLanguageLevel,
    leadPlan: null,
    papers: [],
    literatureSummary: null,
    stats: null,
    dataSummary: null,
    hypotheses: null,
    experimentResult: null,
    criticReview: null,
    revisionCount: 0,
  };

  try {
    updateProjectState(projectId, {
      status: 'running',
      progress: 4,
      currentStage: 'Your research team is getting started...',
      activeAgent: 'lead',
      revisionCount: 0,
    });
    emit({
      type: 'state',
      projectId,
      progress: 4,
      currentStage: 'Your research team is getting started...',
      activeAgent: 'lead',
      status: 'running',
    });
    pushActivity(projectId, 'lead', 'info', 'Your research team is getting started...');

    // ===================================================
    // NODE 1: Research Lead Agent
    // ===================================================
    upsertAgentRun({
      projectId,
      agentId: 'lead',
      status: 'working',
      attempt: 1,
      startedAt: nowIso(),
      summary: 'Planning the research workflow and dividing tasks.',
    });
    emit({ type: 'agent', projectId, agentId: 'lead', agentStatus: 'working', summary: 'Planning the research workflow...' });

    const leadResp = await runStructuredAgentCall<{
      planSummary: string;
      keyVariablesToCheck: string[];
      literatureSearchQuery: string;
      teamAssignments: { agent: string; task: string }[];
      plainGoal: string;
    }>({
      systemInstruction: `You are the Research Lead Agent inside SYNORA, coordinating a 7-agent scientific research team. ${languageNote}`,
      prompt: `Research Title: ${state.title}
Research Question: ${state.question}
Field: ${state.field}
Description: ${state.description || 'Not provided'}
Objectives: ${state.objectives || 'Not specified'}
Dataset Attached: ${project.datasetId ? 'Yes' : 'No (literature-based workflow)'}

Create a clear, practical research plan for your team.`,
      schema: {
        type: 'object',
        properties: {
          planSummary: { type: 'string' },
          keyVariablesToCheck: { type: 'array', items: { type: 'string' } },
          literatureSearchQuery: { type: 'string', description: 'Short 3-6 keyword academic search query for OpenAlex' },
          teamAssignments: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                agent: { type: 'string' },
                task: { type: 'string' },
              },
              required: ['agent', 'task'],
            },
          },
          plainGoal: { type: 'string' },
        },
        required: ['planSummary', 'keyVariablesToCheck', 'literatureSearchQuery', 'teamAssignments', 'plainGoal'],
      },
    });

    state.leadPlan = leadResp.data as unknown as Record<string, unknown>;
    upsertAgentRun({
      projectId,
      agentId: 'lead',
      status: 'completed',
      attempt: 1,
      summary: leadResp.data.planSummary,
      outputJson: state.leadPlan,
      completedAt: nowIso(),
      providerUsed: leadResp.providerUsed,
    });
    updateProjectState(projectId, { progress: 18, currentStage: 'Finding useful research papers and checking your data...' });
    emit({
      type: 'agent',
      projectId,
      agentId: 'lead',
      agentStatus: 'completed',
      summary: leadResp.data.planSummary,
      progress: 18,
    });
    pushActivity(projectId, 'lead', 'success', 'Research plan ready. Assigned tasks to Literature and Data agents.');

    // ===================================================
    // NODE 2 & 3 (PARALLEL): Literature Agent + Data Agent
    // ===================================================
    const runLiteratureNode = async () => {
      upsertAgentRun({
        projectId,
        agentId: 'literature',
        status: 'working',
        attempt: 1,
        startedAt: nowIso(),
        summary: 'Searching OpenAlex and CrossRef for real scientific papers...',
      });
      emit({ type: 'agent', projectId, agentId: 'literature', agentStatus: 'working', summary: 'Finding useful research papers...' });
      pushActivity(projectId, 'literature', 'info', 'Finding useful research papers...');

      const query = leadResp.data.literatureSearchQuery || state.question;
      const retrieved = await searchScientificPapers(query, 6);

      if (retrieved.papers.length === 0) {
        const emptyOut = {
          sourceUsed: retrieved.sourceUsed,
          paperCount: 0,
          keyThemes: [],
          researchGaps: [retrieved.warning || 'No papers matched this search query.'],
          overview: retrieved.warning || 'No matching scientific papers were found in OpenAlex or CrossRef.',
        };
        state.papers = [];
        state.literatureSummary = emptyOut;
        replacePapers(projectId, []);
        upsertAgentRun({
          projectId,
          agentId: 'literature',
          status: 'needs_review',
          attempt: 1,
          summary: emptyOut.overview,
          outputJson: emptyOut,
          completedAt: nowIso(),
          providerUsed: retrieved.sourceUsed,
        });
        emit({ type: 'agent', projectId, agentId: 'literature', agentStatus: 'needs_review', summary: emptyOut.overview });
        pushActivity(projectId, 'literature', 'warning', emptyOut.overview);
        return;
      }

      const paperDigest = retrieved.papers
        .map(
          (p, i) =>
            `[${i}] Title: ${p.title}\nAuthors: ${p.authors.join(', ') || 'Unknown'}\nYear: ${p.year ?? 'n/a'}\nAbstract: ${p.abstract.slice(0, 450)}`
        )
        .join('\n\n');

      const litAI = await runStructuredAgentCall<{
        overview: string;
        keyThemes: string[];
        researchGaps: string[];
        paperSummaries: { index: number; plainSummary: string }[];
      }>({
        systemInstruction: `You are the Literature Agent inside SYNORA. ONLY summarize the real retrieved papers supplied below. NEVER invent new papers, authors, DOIs, or citations. ${languageNote}`,
        prompt: `Research Question: ${state.question}

Retrieved Scientific Papers from ${retrieved.sourceUsed}:
${paperDigest}

Summarize what these exact papers say, identify common themes and research gaps, and provide a 1-2 sentence plain-English summary for each paper index.`,
        schema: {
          type: 'object',
          properties: {
            overview: { type: 'string' },
            keyThemes: { type: 'array', items: { type: 'string' } },
            researchGaps: { type: 'array', items: { type: 'string' } },
            paperSummaries: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  index: { type: 'integer' },
                  plainSummary: { type: 'string' },
                },
                required: ['index', 'plainSummary'],
              },
            },
          },
          required: ['overview', 'keyThemes', 'researchGaps', 'paperSummaries'],
        },
      });

      const paperSummaries = Array.isArray(litAI.data?.paperSummaries) ? litAI.data.paperSummaries : [];
      const summaryMap = new Map(paperSummaries.map((s) => [s.index, s.plainSummary]));
      const storedPapers = retrieved.papers.map((p, idx) => ({
        ...p,
        aiSummary: summaryMap.get(idx) || 'Retrieved peer-reviewed reference relevant to your research question.',
      }));
      replacePapers(projectId, storedPapers);
      state.papers = storedPapers.map((p) => ({ ...p, projectId }));
      state.literatureSummary = {
        sourceUsed: retrieved.sourceUsed,
        paperCount: storedPapers.length,
        overview: litAI.data?.overview || 'Summarized the retrieved peer-reviewed papers.',
        keyThemes: Array.isArray(litAI.data?.keyThemes) ? litAI.data.keyThemes : [],
        researchGaps: Array.isArray(litAI.data?.researchGaps) ? litAI.data.researchGaps : [],
      };

      upsertAgentRun({
        projectId,
        agentId: 'literature',
        status: 'completed',
        attempt: 1,
        summary: `Retrieved ${storedPapers.length} real papers from ${retrieved.sourceUsed}. ${litAI.data.overview}`,
        outputJson: state.literatureSummary,
        completedAt: nowIso(),
        providerUsed: `${retrieved.sourceUsed} + ${litAI.providerUsed}`,
      });
      emit({
        type: 'agent',
        projectId,
        agentId: 'literature',
        agentStatus: 'completed',
        summary: `Found ${storedPapers.length} real papers from ${retrieved.sourceUsed}.`,
      });
      pushActivity(projectId, 'literature', 'success', `Found ${storedPapers.length} real scientific papers from ${retrieved.sourceUsed}.`);
    };

    const runDataNode = async () => {
      upsertAgentRun({
        projectId,
        agentId: 'data',
        status: 'working',
        attempt: 1,
        startedAt: nowIso(),
        summary: 'Checking your uploaded data and calculating descriptive statistics...',
      });
      emit({ type: 'agent', projectId, agentId: 'data', agentStatus: 'working', summary: 'Checking your uploaded data...' });
      pushActivity(projectId, 'data', 'info', 'Checking your uploaded data...');

      if (!project.datasetId) {
        const litOnlyOut = {
          mode: 'literature_only',
          note: 'No dataset was uploaded for this project, so analysis continues using published scientific literature.',
          dataQuality: 'Literature-only mode',
          recommendations: ['Upload a CSV or Excel dataset later if you want statistical tests and regression charts.'],
        };
        state.dataSummary = litOnlyOut;
        upsertAgentRun({
          projectId,
          agentId: 'data',
          status: 'completed',
          attempt: 1,
          summary: litOnlyOut.note,
          outputJson: litOnlyOut,
          completedAt: nowIso(),
          providerUsed: 'synora-stats-engine',
        });
        emit({ type: 'agent', projectId, agentId: 'data', agentStatus: 'completed', summary: 'Literature-only workflow confirmed.' });
        pushActivity(projectId, 'data', 'info', 'No dataset attached — continuing with literature-based research.');
        return;
      }

      const ds = getDataset(project.datasetId);
      if (!ds) {
        throw new Error('Attached dataset could not be found in the database.');
      }

      const stats = analyzeDataset(ds.id, ds.rawRows, { researchQuestion: state.question });
      saveStatsResult(projectId, ds.id, stats);
      state.stats = stats;

      const dataAI = await runStructuredAgentCall<{
        summary: string;
        dataQualityNote: string;
        keyPatterns: string[];
        cleaningSteps: string[];
      }>({
        systemInstruction: `You are the Data Agent inside SYNORA. Explain ONLY the exact computed dataset summary below. Never invent numbers. ${languageNote}`,
        prompt: `Dataset: ${ds.originalName} (${ds.isSample ? 'Explicitly chosen sample dataset' : 'User-uploaded dataset'})
Rows: ${stats.rowCount}, Columns: ${stats.columnCount}, Missing Values: ${stats.missingTotal}, Complete Numeric Rows: ${stats.cleanedRows}
Numeric Columns: ${stats.numericColumns.join(', ') || 'None'}
Categorical Columns: ${stats.categoricalColumns.join(', ') || 'None'}
Descriptive Stats:
${stats.descriptives
  .map((c) =>
    c.type === 'numeric'
      ? `- ${c.name}: mean=${c.mean}, median=${c.median}, std=${c.stdDev}, min=${c.min}, max=${c.max}, missing=${c.missingCount}`
      : `- ${c.name} (${c.type}): unique=${c.uniqueCount}, missing=${c.missingCount}`
  )
  .join('\n')}`,
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            dataQualityNote: { type: 'string' },
            keyPatterns: { type: 'array', items: { type: 'string' } },
            cleaningSteps: { type: 'array', items: { type: 'string' } },
          },
          required: ['summary', 'dataQualityNote', 'keyPatterns', 'cleaningSteps'],
        },
      });

      state.dataSummary = {
        ...dataAI.data,
        datasetName: ds.originalName,
        isSample: ds.isSample,
        rowCount: stats.rowCount,
        columnCount: stats.columnCount,
        missingTotal: stats.missingTotal,
      };

      upsertAgentRun({
        projectId,
        agentId: 'data',
        status: 'completed',
        attempt: 1,
        summary: dataAI.data.summary,
        outputJson: state.dataSummary,
        completedAt: nowIso(),
        providerUsed: `synora-stats-engine + ${dataAI.providerUsed}`,
      });
      emit({
        type: 'agent',
        projectId,
        agentId: 'data',
        agentStatus: 'completed',
        summary: `Inspected ${stats.rowCount} rows and ${stats.columnCount} columns.`,
      });
      pushActivity(projectId, 'data', 'success', `Checked "${ds.originalName}" (${stats.rowCount} rows, ${stats.missingTotal} missing values).`);
    };

    await Promise.all([runLiteratureNode(), runDataNode()]);

    updateProjectState(projectId, {
      progress: 48,
      currentStage: 'Preparing research ideas...',
      activeAgent: 'hypothesis',
    });
    emit({ type: 'state', projectId, progress: 48, currentStage: 'Preparing research ideas...', activeAgent: 'hypothesis' });

    // ===================================================
    // NODE 4: Hypothesis Agent
    // ===================================================
    upsertAgentRun({
      projectId,
      agentId: 'hypothesis',
      status: 'working',
      attempt: 1,
      startedAt: nowIso(),
      summary: 'Generating testable hypotheses from literature and data...',
    });
    emit({ type: 'agent', projectId, agentId: 'hypothesis', agentStatus: 'working', summary: 'Preparing research ideas...' });
    pushActivity(projectId, 'hypothesis', 'info', 'Preparing research ideas...');

    const hypResp = await runStructuredAgentCall<{
      primaryHypothesis: string;
      nullHypothesis: string;
      alternativeHypothesis: string;
      reasoning: string;
      secondaryIdeas: { statement: string; suggestedTest: string; reasoning: string }[];
    }>({
      systemInstruction: `You are the Hypothesis Agent inside SYNORA. Formulate careful, testable scientific hypotheses grounded in the literature and dataset columns. Never claim a hypothesis is proven. ${languageNote}`,
      prompt: `Research Question: ${state.question}
Literature Overview: ${JSON.stringify(state.literatureSummary ?? {})}
Available Columns: ${state.stats ? state.stats.numericColumns.join(', ') : 'No dataset uploaded'}
Top Correlations: ${state.stats ? JSON.stringify(state.stats.topCorrelations.slice(0, 4)) : 'None'}`,
      schema: {
        type: 'object',
        properties: {
          primaryHypothesis: { type: 'string' },
          nullHypothesis: { type: 'string' },
          alternativeHypothesis: { type: 'string' },
          reasoning: { type: 'string' },
          secondaryIdeas: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                statement: { type: 'string' },
                suggestedTest: { type: 'string' },
                reasoning: { type: 'string' },
              },
              required: ['statement', 'suggestedTest', 'reasoning'],
            },
          },
        },
        required: ['primaryHypothesis', 'nullHypothesis', 'alternativeHypothesis', 'reasoning', 'secondaryIdeas'],
      },
    });

    state.hypotheses = hypResp.data as unknown as Record<string, unknown>;
    upsertAgentRun({
      projectId,
      agentId: 'hypothesis',
      status: 'completed',
      attempt: 1,
      summary: hypResp.data.primaryHypothesis,
      outputJson: state.hypotheses,
      completedAt: nowIso(),
      providerUsed: hypResp.providerUsed,
    });
    updateProjectState(projectId, { progress: 64, currentStage: 'Running statistical tests...', activeAgent: 'experiment' });
    emit({
      type: 'agent',
      projectId,
      agentId: 'hypothesis',
      agentStatus: 'completed',
      summary: hypResp.data.primaryHypothesis,
      progress: 64,
    });
    pushActivity(projectId, 'hypothesis', 'success', 'Created testable hypotheses for your research question.');

    // ===================================================
    // NODE 5 & 6: Experiment Agent + Critic Agent Loop
    // ===================================================
    const runExperimentAndCritic = async (attempt: number, criticGuidance?: string) => {
      upsertAgentRun({
        projectId,
        agentId: 'experiment',
        status: 'working',
        attempt,
        startedAt: nowIso(),
        summary: attempt > 1 ? 'Re-running statistical checks using Critic feedback...' : 'Running correlation and OLS regression tests...',
      });
      emit({
        type: 'agent',
        projectId,
        agentId: 'experiment',
        agentStatus: 'working',
        summary: attempt > 1 ? 'Refining statistical tests...' : 'Running statistical tests...',
      });
      pushActivity(
        projectId,
        'experiment',
        'info',
        attempt > 1 ? 'Re-running statistical tests after Critic Agent feedback...' : 'Running statistical tests...'
      );

      // On revision pass, try testing single primary predictor if multivariate had collinearity or extra predictor
      if (attempt > 1 && project.datasetId && state.stats?.regression) {
        const ds = getDataset(project.datasetId);
        if (ds && state.stats.numericColumns.length >= 2) {
          const currentTarget = state.stats.regression.target;
          const bestPredictor = state.stats.regression.predictors[0];
          const updatedReg =
            state.stats.regression.predictors.length > 1
              ? runOlsRegression(ds.rawRows, currentTarget, [bestPredictor])
              : state.stats.regression;
          if (updatedReg) {
            state.stats = { ...state.stats, regression: updatedReg };
            saveStatsResult(projectId, ds.id, state.stats);
          }
        }
      }

      const expResp = await runStructuredAgentCall<{
        summary: string;
        findings: string[];
        statisticalInterpretation: string;
        hypothesisEvaluation: string;
        caveats: string[];
      }>({
        systemInstruction: `You are the Experiment Agent inside SYNORA. Interpret ONLY the real statistical results supplied below. CRITICAL RULE: Never say a hypothesis is "proven" solely because p < 0.05 — say whether the evidence is consistent with or supports rejecting the null hypothesis. ${languageNote}`,
        prompt: `Research Question: ${state.question}
Hypothesis: ${JSON.stringify(state.hypotheses)}
Revision Pass: ${attempt}${criticGuidance ? `\nCritic Feedback to address: ${criticGuidance}` : ''}
Computed Statistics:
${
  state.stats
    ? JSON.stringify({
        rowCount: state.stats.rowCount,
        topCorrelations: state.stats.topCorrelations.slice(0, 6),
        regression: state.stats.regression
          ? {
              target: state.stats.regression.target,
              predictors: state.stats.regression.predictors,
              n: state.stats.regression.n,
              rSquared: state.stats.regression.rSquared,
              adjRSquared: state.stats.regression.adjRSquared,
              fStat: state.stats.regression.fStat,
              fPValue: state.stats.regression.fPValue,
              rmse: state.stats.regression.rmse,
              coefficients: state.stats.regression.coefficients,
            }
          : null,
      })
    : 'No quantitative dataset uploaded (literature synthesis experiment only).'
}`,
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            findings: { type: 'array', items: { type: 'string' } },
            statisticalInterpretation: { type: 'string' },
            hypothesisEvaluation: { type: 'string' },
            caveats: { type: 'array', items: { type: 'string' } },
          },
          required: ['summary', 'findings', 'statisticalInterpretation', 'hypothesisEvaluation', 'caveats'],
        },
      });

      if (state.stats?.regression) {
        const dsRow = project.datasetId ? getDataset(project.datasetId) : null;
        recordExperiment({
          projectId,
          name: `Agent Experiment (Pass ${attempt}): ${state.stats.regression.target}`,
          experimentType: 'ols_regression',
          datasetId: dsRow?.id ?? null,
          datasetName: dsRow?.originalName ?? null,
          datasetChecksum: dsRow ? computeRowsChecksum(dsRow.rawRows) : null,
          preprocessingNotes: `Missing values: ${state.stats.missingTotal}, Duplicates: ${state.stats.duplicateCount ?? 0}, Listwise complete rows used: ${state.stats.regression.n}`,
          config: {
            target: state.stats.regression.target,
            predictors: state.stats.regression.predictors,
            alpha: 0.05,
            attempt,
          },
          metrics: {
            rSquared: state.stats.regression.rSquared,
            adjRSquared: state.stats.regression.adjRSquared,
            fStat: state.stats.regression.fStat,
            fPValue: state.stats.regression.fPValue,
            rmse: state.stats.regression.rmse,
            n: state.stats.regression.n,
          },
          methodologyNote: criticGuidance || 'Automated OLS regression executed by Experiment Agent.',
          notes: expResp.data.summary,
        });
      }

      const expStarted = nowIso();
      state.experimentResult = expResp.data as unknown as Record<string, unknown>;
      upsertAgentRun({
        projectId,
        agentId: 'experiment',
        status: 'completed',
        attempt,
        summary: expResp.data.summary,
        outputJson: state.experimentResult,
        completedAt: expStarted,
        providerUsed: state.stats ? `synora-stats-engine + ${expResp.providerUsed}` : expResp.providerUsed,
      });
      recordAgentHistory({
        projectId,
        agentId: 'experiment',
        status: 'completed',
        attempt,
        startedAt: expStarted,
        providerUsed: state.stats ? `synora-stats-engine + ${expResp.providerUsed}` : expResp.providerUsed,
        summary: expResp.data.summary,
      });
      updateProjectState(projectId, { progress: 76, currentStage: 'Reviewing research findings...', activeAgent: 'critic' });
      emit({
        type: 'agent',
        projectId,
        agentId: 'experiment',
        agentStatus: 'completed',
        summary: expResp.data.summary,
        progress: 76,
      });
      pushActivity(projectId, 'experiment', 'success', 'Finished statistical experiments and plain-language interpretation.');

      // Critic Agent
      upsertAgentRun({
        projectId,
        agentId: 'critic',
        status: 'working',
        attempt,
        startedAt: nowIso(),
        summary: 'Checking methodology, limitations, and alignment with literature...',
      });
      emit({ type: 'agent', projectId, agentId: 'critic', agentStatus: 'working', summary: 'Reviewing research findings...' });
      pushActivity(projectId, 'critic', 'info', 'Reviewing research findings...');

      const criticResp = await runStructuredAgentCall<{
        verdict: 'approved' | 'needs_revision';
        overallAssessment: string;
        methodologyCheck: string;
        literatureAlignment: string;
        limitations: string[];
        possibleErrors: string[];
        improvementSuggestions: string[];
        revisionReason: string;
      }>({
        systemInstruction: `You are the Critic Agent inside SYNORA, responsible for honest scientific quality review. Check sample size, confounding variables, correlation-vs-causation caution, missing data, and whether conclusions stay faithful to the evidence. Only set verdict="needs_revision" on attempt 1 if there is a concrete check (like a multi-predictor regression with small n or sensitivity check) worth refining. ${languageNote}`,
        prompt: `Attempt: ${attempt}
Research Question: ${state.question}
Dataset Rows: ${state.stats?.rowCount ?? 0}
Papers Found: ${state.papers.length}
Hypothesis: ${JSON.stringify(state.hypotheses)}
Experiment Output: ${JSON.stringify(state.experimentResult)}
Regression Summary: ${state.stats?.regression ? JSON.stringify({ n: state.stats.regression.n, rSquared: state.stats.regression.rSquared, predictors: state.stats.regression.predictors }) : 'None'}`,
        schema: {
          type: 'object',
          properties: {
            verdict: { type: 'string', description: 'Must be "approved" or "needs_revision"' },
            overallAssessment: { type: 'string' },
            methodologyCheck: { type: 'string' },
            literatureAlignment: { type: 'string' },
            limitations: { type: 'array', items: { type: 'string' } },
            possibleErrors: { type: 'array', items: { type: 'string' } },
            improvementSuggestions: { type: 'array', items: { type: 'string' } },
            revisionReason: { type: 'string' },
          },
          required: [
            'verdict',
            'overallAssessment',
            'methodologyCheck',
            'literatureAlignment',
            'limitations',
            'possibleErrors',
            'improvementSuggestions',
            'revisionReason',
          ],
        },
      });

      const normalizedVerdict =
        String(criticResp.data?.verdict ?? '').trim().toLowerCase() === 'needs_revision'
          ? 'needs_revision'
          : 'approved';
      const limitations = Array.isArray(criticResp.data?.limitations) ? criticResp.data.limitations : [];
      const possibleErrors = Array.isArray(criticResp.data?.possibleErrors) ? criticResp.data.possibleErrors : [];
      const improvementSuggestions = Array.isArray(criticResp.data?.improvementSuggestions)
        ? criticResp.data.improvementSuggestions
        : [];

      const shouldRevise =
        attempt === 1 &&
        settings.autoCriticRevision &&
        Boolean(project.datasetId) &&
        normalizedVerdict === 'needs_revision' &&
        (state.stats?.regression?.predictors.length ?? 0) > 1;

      state.criticReview = {
        ...criticResp.data,
        verdict: normalizedVerdict,
        limitations,
        possibleErrors,
        improvementSuggestions,
        triggeredRevision: shouldRevise,
        attemptReviewed: attempt,
      };

      upsertAgentRun({
        projectId,
        agentId: 'critic',
        status: shouldRevise ? 'needs_review' : 'completed',
        attempt,
        summary: criticResp.data.overallAssessment,
        outputJson: state.criticReview,
        completedAt: nowIso(),
        providerUsed: criticResp.providerUsed,
      });

      if (shouldRevise) {
        state.revisionCount = 1;
        updateProjectState(projectId, {
          revisionCount: 1,
          currentStage: 'Critic Agent requested a quick sensitivity revision...',
          progress: 72,
        });
        emit({
          type: 'agent',
          projectId,
          agentId: 'critic',
          agentStatus: 'needs_review',
          summary: criticResp.data.revisionReason || 'Requested a simplified regression check.',
          revisionCount: 1,
        });
        pushActivity(
          projectId,
          'critic',
          'warning',
          `Critic Agent requested a revision pass: ${criticResp.data.revisionReason || 'Checking simpler model specification.'}`
        );
        await runExperimentAndCritic(2, criticResp.data.revisionReason || improvementSuggestions[0]);
      } else {
        emit({
          type: 'agent',
          projectId,
          agentId: 'critic',
          agentStatus: 'completed',
          summary: criticResp.data.overallAssessment,
          progress: 86,
        });
        pushActivity(projectId, 'critic', 'success', 'Quality review completed with clear limitations and suggestions.');
      }
    };

    await runExperimentAndCritic(1);

    // ===================================================
    // NODE 7: Report Agent
    // ===================================================
    updateProjectState(projectId, { progress: 88, currentStage: 'Preparing your final report...', activeAgent: 'report' });
    emit({ type: 'state', projectId, progress: 88, currentStage: 'Preparing your final report...', activeAgent: 'report' });
    upsertAgentRun({
      projectId,
      agentId: 'report',
      status: 'working',
      attempt: 1,
      startedAt: nowIso(),
      summary: 'Combining all 7 agent findings into a 14-section report...',
    });
    emit({ type: 'agent', projectId, agentId: 'report', agentStatus: 'working', summary: 'Preparing your final report...' });
    pushActivity(projectId, 'report', 'info', 'Preparing your final report...');

    const referencesText =
      state.papers.length > 0
        ? state.papers
            .map((p, idx) => {
              const authors = p.authors.length > 0 ? p.authors.join(', ') : 'Unknown authors';
              const doiPart = p.doi ? ` https://doi.org/${p.doi}` : p.url ? ` ${p.url}` : '';
              return `${idx + 1}. ${authors} (${p.year ?? 'n.d.'}). "${p.title}." ${p.journal}.${doiPart}`;
            })
            .join('\n')
        : 'No external references were retrieved for this run.';

    const reportResp = await runStructuredAgentCall<ResearchReportSections>({
      systemInstruction: `You are the Report Agent inside SYNORA. Produce a complete, well-structured scientific report using ONLY the actual retrieved papers and real computed statistics supplied below. NEVER invent statistics, papers, authors, or DOIs. Copy references accurately. Never claim statistical significance proves causation. ${languageNote}`,
      prompt: `Title: ${state.title}
Research Question: ${state.question}
Field: ${state.field}
Objectives: ${state.objectives || 'Not specified'}
Description: ${state.description || 'Not provided'}
Literature Summary: ${JSON.stringify(state.literatureSummary ?? {})}
Dataset Summary: ${JSON.stringify(state.dataSummary ?? {})}
Statistics: ${state.stats ? JSON.stringify({ rowCount: state.stats.rowCount, columnCount: state.stats.columnCount, missingTotal: state.stats.missingTotal, topCorrelations: state.stats.topCorrelations.slice(0, 6), regression: state.stats.regression }) : 'No dataset uploaded'}
Hypotheses: ${JSON.stringify(state.hypotheses ?? {})}
Experiment Findings: ${JSON.stringify(state.experimentResult ?? {})}
Critic Review: ${JSON.stringify(state.criticReview ?? {})}
Exact Real References (copy into "references" verbatim):
${referencesText}`,
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          abstract: { type: 'string' },
          introduction: { type: 'string' },
          literatureReview: { type: 'string' },
          objectives: { type: 'string' },
          hypothesis: { type: 'string' },
          methodology: { type: 'string' },
          datasetDescription: { type: 'string' },
          statisticalAnalysis: { type: 'string' },
          experimentalResults: { type: 'string' },
          discussion: { type: 'string' },
          limitations: { type: 'string' },
          conclusion: { type: 'string' },
          references: { type: 'string' },
        },
        required: [
          'title',
          'abstract',
          'introduction',
          'literatureReview',
          'objectives',
          'hypothesis',
          'methodology',
          'datasetDescription',
          'statisticalAnalysis',
          'experimentalResults',
          'discussion',
          'limitations',
          'conclusion',
          'references',
        ],
      },
      thinkingLevel: 'medium',
    });

    // Guarantee verbatim real references and complete string sections
    const rd = reportResp.data ?? ({} as Partial<ResearchReportSections>);
    const finalSections: ResearchReportSections = {
      title: String(rd.title ?? state.title),
      abstract: String(rd.abstract ?? ''),
      introduction: String(rd.introduction ?? ''),
      literatureReview: String(rd.literatureReview ?? ''),
      objectives: String(rd.objectives ?? state.objectives ?? ''),
      hypothesis: String(rd.hypothesis ?? ''),
      methodology: String(rd.methodology ?? ''),
      datasetDescription: String(rd.datasetDescription ?? ''),
      statisticalAnalysis: String(rd.statisticalAnalysis ?? ''),
      experimentalResults: String(rd.experimentalResults ?? ''),
      discussion: String(rd.discussion ?? ''),
      limitations: String(rd.limitations ?? ''),
      conclusion: String(rd.conclusion ?? ''),
      references: referencesText,
    };
    saveReport(projectId, finalSections.title || state.title, finalSections, reportResp.providerUsed);

    upsertAgentRun({
      projectId,
      agentId: 'report',
      status: 'completed',
      attempt: 1,
      summary: 'Final 14-section scientific report generated and saved.',
      outputJson: { sectionCount: 14, reportTitle: finalSections.title },
      completedAt: nowIso(),
      providerUsed: reportResp.providerUsed,
    });

    updateProjectState(projectId, {
      status: 'completed',
      progress: 100,
      currentStage: 'All 7 research agents finished! Your report is ready.',
      activeAgent: null,
    });

    emit({
      type: 'agent',
      projectId,
      agentId: 'report',
      agentStatus: 'completed',
      summary: 'Final report is ready to preview, edit, and download.',
      progress: 100,
    });
    pushActivity(projectId, 'report', 'success', 'Your complete 14-section research report is ready!');
    emit({
      type: 'done',
      projectId,
      status: 'completed',
      progress: 100,
      currentStage: 'All 7 research agents finished! Your report is ready.',
      activeAgent: null,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'An unexpected error interrupted the research workflow.';
    const current = getProjectRow(projectId);
    const failingAgent = current?.activeAgent ?? 'lead';
    upsertAgentRun({
      projectId,
      agentId: failingAgent,
      status: 'failed',
      errorMessage: message,
      summary: message,
      completedAt: nowIso(),
      providerUsed: 'error',
    });
    recordAgentHistory({
      projectId,
      agentId: failingAgent,
      status: 'failed',
      attempt: 1,
      startedAt: nowIso(),
      providerUsed: 'error',
      summary: message,
      errorMessage: message,
    });
    updateProjectState(projectId, {
      status: 'failed',
      currentStage: message,
      activeAgent: null,
    });
    pushActivity(projectId, failingAgent, 'error', message);
    emit({
      type: 'error',
      projectId,
      status: 'failed',
      agentId: failingAgent,
      agentStatus: 'failed',
      error: message,
      currentStage: message,
    });
  } finally {
    activeRuns.delete(projectId);
  }
}

export async function retrySingleAgent(projectId: string, agentId: AgentId): Promise<void> {
  if (activeRuns.has(projectId)) {
    throw new Error('This project workflow is already running. Please wait for it to finish.');
  }
  const project = getProjectRow(projectId);
  if (!project) {
    throw new Error('Project not found.');
  }
  const settings = getSettings();
  const languageNote = languageTone(settings.preferredLanguageLevel);
  const existingRuns = getAgentRuns(projectId);
  const prevRun = existingRuns.find((r) => r.agentId === agentId);
  const nextAttempt = (prevRun?.attempt ?? 0) + 1;
  const startedAt = nowIso();

  upsertAgentRun({
    projectId,
    agentId,
    status: 'working',
    attempt: nextAttempt,
    startedAt,
    errorMessage: null,
    summary: `Retrying ${agentId} agent (attempt #${nextAttempt})...`,
  });
  emit({ type: 'agent', projectId, agentId, agentStatus: 'working', summary: `Retrying (attempt #${nextAttempt})...` });
  pushActivity(projectId, agentId, 'info', `Retrying ${agentId} agent (attempt #${nextAttempt})...`);

  try {
    const papers = getPapers(projectId);
    const stats = getStatsResult(projectId);

    if (agentId === 'literature') {
      const retrieved = await searchScientificPapers(project.question, 6);
      if (retrieved.papers.length > 0) {
        const stored = retrieved.papers.map((p) => ({
          ...p,
          aiSummary: 'Retrieved peer-reviewed reference relevant to your research question.',
        }));
        replacePapers(projectId, stored);
      }
      const summary = `Refreshed ${retrieved.papers.length} real papers from ${retrieved.sourceUsed}.`;
      upsertAgentRun({
        projectId,
        agentId,
        status: retrieved.papers.length > 0 ? 'completed' : 'needs_review',
        attempt: nextAttempt,
        summary,
        completedAt: nowIso(),
        providerUsed: retrieved.sourceUsed,
      });
      recordAgentHistory({
        projectId,
        agentId,
        status: retrieved.papers.length > 0 ? 'completed' : 'needs_review',
        attempt: nextAttempt,
        startedAt,
        providerUsed: retrieved.sourceUsed,
        summary,
      });
      pushActivity(projectId, agentId, 'success', summary);
      emit({ type: 'agent', projectId, agentId, agentStatus: 'completed', summary });
      return;
    }

    if (agentId === 'data' && project.datasetId) {
      const ds = getDataset(project.datasetId);
      if (!ds) throw new Error('Attached dataset not found.');
      const recomputed = analyzeDataset(ds.id, ds.rawRows, { researchQuestion: project.question });
      saveStatsResult(projectId, ds.id, recomputed);
      const summary = `Re-analyzed ${recomputed.rowCount} rows, ${recomputed.missingTotal} missing values, ${recomputed.duplicateCount ?? 0} duplicates.`;
      upsertAgentRun({
        projectId,
        agentId,
        status: 'completed',
        attempt: nextAttempt,
        summary,
        outputJson: { rowCount: recomputed.rowCount, missingTotal: recomputed.missingTotal, duplicateCount: recomputed.duplicateCount ?? 0 },
        completedAt: nowIso(),
        providerUsed: 'synora-stats-engine',
      });
      recordAgentHistory({
        projectId,
        agentId,
        status: 'completed',
        attempt: nextAttempt,
        startedAt,
        providerUsed: 'synora-stats-engine',
        summary,
      });
      pushActivity(projectId, agentId, 'success', summary);
      emit({ type: 'agent', projectId, agentId, agentStatus: 'completed', summary });
      return;
    }

    const resp = await runStructuredAgentCall<{ summary: string; keyPoints: string[] }>({
      systemInstruction: `You are the ${agentId} agent inside SYNORA. Provide a concise, grounded retry output using only the provided project context. ${languageNote}`,
      prompt: `Title: ${project.title}\nQuestion: ${project.question}\nPapers count: ${papers.length}\nDataset stats available: ${stats ? `Yes (${stats.rowCount} rows, R²=${stats.regression?.rSquared ?? 'n/a'})` : 'No'}`,
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          keyPoints: { type: 'array', items: { type: 'string' } },
        },
        required: ['summary', 'keyPoints'],
      },
    });
    upsertAgentRun({
      projectId,
      agentId,
      status: 'completed',
      attempt: nextAttempt,
      summary: resp.data.summary,
      outputJson: resp.data as unknown as Record<string, unknown>,
      completedAt: nowIso(),
      providerUsed: resp.providerUsed,
    });
    recordAgentHistory({
      projectId,
      agentId,
      status: 'completed',
      attempt: nextAttempt,
      startedAt,
      providerUsed: resp.providerUsed,
      summary: resp.data.summary,
    });
    pushActivity(projectId, agentId, 'success', `${agentId} agent retry succeeded.`);
    emit({ type: 'agent', projectId, agentId, agentStatus: 'completed', summary: resp.data.summary });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Retry failed.';
    upsertAgentRun({
      projectId,
      agentId,
      status: 'failed',
      attempt: nextAttempt,
      errorMessage: msg,
      summary: msg,
      completedAt: nowIso(),
      providerUsed: 'error',
    });
    recordAgentHistory({
      projectId,
      agentId,
      status: 'failed',
      attempt: nextAttempt,
      startedAt,
      providerUsed: 'error',
      summary: msg,
      errorMessage: msg,
    });
    pushActivity(projectId, agentId, 'error', `${agentId} retry failed: ${msg}`);
    emit({ type: 'agent', projectId, agentId, agentStatus: 'failed', summary: msg });
    throw err;
  }
}

