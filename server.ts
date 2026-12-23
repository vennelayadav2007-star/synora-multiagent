import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { createServer as createViteServer } from 'vite';
import {
  createProject,
  deleteExperiment,
  deleteProject,
  getAllPapers,
  getDashboardSummary,
  getDataset,
  getPapers,
  getProjectDetail,
  getProjectRow,
  getReport,
  getSettings,
  getStatsResult,
  listCitationChecks,
  listExperiments,
  listMethodologies,
  listProjects,
  listReports,
  logActivity,
  makeId,
  recordExperiment,
  saveCitationCheck,
  saveDataset,
  saveIeeePaper,
  saveLiteratureSynthesis,
  saveMethodology,
  saveReport,
  saveSettings,
  saveStatsResult,
  updateProjectState,
  UPLOAD_DIR,
} from './server/db.ts';
import {
  analyzeDataset,
  computeRowsChecksum,
  getSamplePlantGrowthCsv,
  parseSpreadsheetBuffer,
  runHypothesisTest,
  summarizeColumns,
} from './server/stats.ts';
import { isGeminiConfigured, runStructuredAgentCall } from './server/ai.ts';
import {
  isProjectRunning,
  retrySingleAgent,
  startResearchWorkflow,
  subscribeToProject,
} from './server/orchestrator.ts';
import { searchScientificPapers } from './server/literature.ts';
import { formatIeeeCitation, verifyAcademicCitation } from './server/citations.ts';
import type {
  AgentId,
  IeeePaperSections,
  LiteratureSynthesis,
  ResearchMethodology,
  ResearchReportSections,
} from './src/types.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const app = express();
app.use(express.json({ limit: '5mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (['.csv', '.xlsx', '.xls'].includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Please upload a CSV (.csv) or Excel (.xlsx, .xls) file.'));
    }
  },
});

// Health & Dashboard
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, geminiConfigured: isGeminiConfigured() });
});

app.get('/api/dashboard', (_req, res) => {
  res.json(getDashboardSummary());
});

// Settings
app.get('/api/settings', (_req, res) => {
  res.json(getSettings());
});

app.put('/api/settings', (req, res) => {
  const updated = saveSettings(req.body ?? {});
  res.json(updated);
});

// Projects CRUD
app.get('/api/projects', (_req, res) => {
  res.json(listProjects());
});

app.post('/api/projects', (req, res) => {
  const { title, question, description, field, objectives, workflowMode, datasetId } = req.body ?? {};
  if (!title || !String(title).trim()) {
    return res.status(400).json({ error: 'Please add a research title.' });
  }
  if (!question || !String(question).trim()) {
    return res.status(400).json({ error: 'Please enter your research question.' });
  }
  const project = createProject({
    title: String(title),
    question: String(question),
    description: description ? String(description) : '',
    field: field ? String(field) : 'General Science',
    objectives: objectives ? String(objectives) : '',
    workflowMode: workflowMode === 'literature_only' ? 'literature_only' : 'full',
    datasetId: datasetId ? String(datasetId) : null,
  });
  res.status(201).json(project);
});

app.get('/api/projects/:id', (req, res) => {
  const detail = getProjectDetail(req.params.id);
  if (!detail) {
    return res.status(404).json({ error: 'Research project not found.' });
  }
  res.json(detail);
});

app.delete('/api/projects/:id', (req, res) => {
  const existing = getProjectRow(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Research project not found.' });
  }
  deleteProject(req.params.id);
  res.json({ ok: true });
});

// Dataset Upload (CSV / Excel)
app.post('/api/datasets/upload', (req, res) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'Could not process the uploaded file.' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Please choose a CSV or Excel file to upload.' });
    }
    try {
      const { rows, headers } = parseSpreadsheetBuffer(req.file.buffer, req.file.originalname);
      const { columns, missingTotal } = summarizeColumns(rows, headers);
      const id = makeId('ds');
      const ext = path.extname(req.file.originalname).toLowerCase();
      const safeFilename = `${id}${ext}`;
      fs.writeFileSync(path.join(UPLOAD_DIR, safeFilename), req.file.buffer);

      const saved = saveDataset({
        id,
        projectId: req.body?.projectId ? String(req.body.projectId) : null,
        filename: safeFilename,
        originalName: req.file.originalname,
        fileType: ext.replace('.', '').toUpperCase(),
        sizeBytes: req.file.size,
        rowCount: rows.length,
        columnCount: columns.length,
        missingTotal,
        columns,
        previewRows: rows.slice(0, 12),
        rawRows: rows,
        isSample: false,
      });

      if (req.body?.projectId) {
        const pid = String(req.body.projectId);
        updateProjectState(pid, { datasetId: id, workflowMode: 'full' });
        const stats = analyzeDataset(id, rows);
        saveStatsResult(pid, id, stats);
        logActivity(pid, 'data', 'info', `Uploaded dataset "${req.file.originalname}" (${rows.length} rows).`);
      }

      res.status(201).json(saved);
    } catch (parseErr) {
      const msg = parseErr instanceof Error ? parseErr.message : 'Unable to read this file format.';
      res.status(400).json({ error: msg });
    }
  });
});

// Explicit optional sample dataset endpoint (only triggered when user clicks the button)
app.post('/api/datasets/sample', (req, res) => {
  try {
    const csv = getSamplePlantGrowthCsv();
    const buf = Buffer.from(csv, 'utf-8');
    const { rows, headers } = parseSpreadsheetBuffer(buf, 'sample_plant_growth.csv');
    const { columns, missingTotal } = summarizeColumns(rows, headers);
    const id = makeId('ds');
    const saved = saveDataset({
      id,
      projectId: req.body?.projectId ? String(req.body.projectId) : null,
      filename: `${id}.csv`,
      originalName: 'sample_plant_growth.csv (Demo Sample)',
      fileType: 'CSV',
      sizeBytes: buf.length,
      rowCount: rows.length,
      columnCount: columns.length,
      missingTotal,
      columns,
      previewRows: rows.slice(0, 12),
      rawRows: rows,
      isSample: true,
    });
    if (req.body?.projectId) {
      const pid = String(req.body.projectId);
      updateProjectState(pid, { datasetId: id, workflowMode: 'full' });
      const stats = analyzeDataset(id, rows);
      saveStatsResult(pid, id, stats);
    }
    res.status(201).json(saved);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Could not create sample dataset.' });
  }
});

// Start multi-agent research workflow
app.post('/api/projects/:id/run', (req, res) => {
  const project = getProjectRow(req.params.id);
  if (!project) {
    return res.status(404).json({ error: 'Research project not found.' });
  }
  if (!isGeminiConfigured()) {
    return res.status(400).json({
      error:
        'GEMINI_API_KEY is not configured yet. Please add your Gemini API key in Settings > Secrets to start the AI research team.',
    });
  }
  if (isProjectRunning(project.id)) {
    return res.json({ ok: true, alreadyRunning: true });
  }
  void startResearchWorkflow(project.id).catch((err) => {
    console.error(`Research workflow failed for ${project.id}:`, err);
  });
  res.status(202).json({ ok: true, started: true });
});

// SSE Live Progress Stream
app.get('/api/projects/:id/stream', (req, res) => {
  const project = getProjectRow(req.params.id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found.' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  // Send immediate snapshot
  res.write(
    `data: ${JSON.stringify({
      type: 'state',
      projectId: project.id,
      progress: project.progress,
      currentStage: project.currentStage,
      activeAgent: project.activeAgent,
      status: project.status,
      revisionCount: project.revisionCount,
      timestamp: new Date().toISOString(),
    })}\n\n`
  );

  const unsubscribe = subscribeToProject(project.id, (payload) => {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  });

  const keepAlive = setInterval(() => {
    if (!res.writableEnded) {
      res.write(': keepalive\n\n');
    }
  }, 15000);

  req.on('close', () => {
    clearInterval(keepAlive);
    unsubscribe();
    res.end();
  });
});

// Interactive OLS Regression Re-run
app.post('/api/projects/:id/regression', (req, res) => {
  const project = getProjectRow(req.params.id);
  if (!project || !project.datasetId) {
    return res.status(400).json({ error: 'Upload a dataset first to run regression analysis.' });
  }
  const ds = getDataset(project.datasetId);
  if (!ds) {
    return res.status(404).json({ error: 'Dataset not found.' });
  }
  const { target, predictors } = req.body ?? {};
  const stats = analyzeDataset(ds.id, ds.rawRows, {
    target: target ? String(target) : undefined,
    predictors: Array.isArray(predictors) ? predictors.map(String) : undefined,
    researchQuestion: project.question,
  });
  saveStatsResult(project.id, ds.id, stats);
  if (stats.regression) {
    recordExperiment({
      projectId: project.id,
      name: `OLS: ${stats.regression.target} ~ ${stats.regression.predictors.join(' + ')}`,
      experimentType: 'ols_regression',
      datasetId: ds.id,
      datasetName: ds.originalName,
      datasetChecksum: computeRowsChecksum(ds.rawRows),
      preprocessingNotes: `Missing: ${stats.missingTotal}, Duplicates: ${stats.duplicateCount ?? 0}, Outliers: ${stats.outlierTotal ?? 0}`,
      config: { target: stats.regression.target, predictors: stats.regression.predictors, alpha: 0.05 },
      metrics: {
        rSquared: stats.regression.rSquared,
        adjRSquared: stats.regression.adjRSquared,
        fStat: stats.regression.fStat,
        fPValue: stats.regression.fPValue,
        rmse: stats.regression.rmse,
        n: stats.regression.n,
      },
      methodologyNote: 'Interactive OLS regression experiment',
      notes: '',
    });
  }
  logActivity(project.id, 'experiment', 'info', `Updated OLS regression predicting "${stats.regression?.target ?? target}".`);
  res.json(stats);
});

// Retry individual agent
app.post('/api/projects/:id/agents/:agentId/retry', async (req, res) => {
  const validAgents: AgentId[] = ['lead', 'literature', 'data', 'hypothesis', 'experiment', 'critic', 'report'];
  const agentId = req.params.agentId as AgentId;
  if (!validAgents.includes(agentId)) {
    return res.status(400).json({ error: 'Invalid agent ID.' });
  }
  try {
    await retrySingleAgent(req.params.id, agentId);
    res.json({ ok: true });
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to retry agent.' });
  }
});

// Hypothesis Testing endpoint (Welch t-test, One-sample t-test, Pearson correlation test)
app.post('/api/projects/:id/hypothesis-test', (req, res) => {
  const project = getProjectRow(req.params.id);
  if (!project || !project.datasetId) {
    return res.status(400).json({ error: 'Upload a dataset first to run a hypothesis test.' });
  }
  const ds = getDataset(project.datasetId);
  if (!ds) return res.status(404).json({ error: 'Dataset not found.' });
  try {
    const { testType, variable, secondVariable, groupColumn, hypothesizedMean, alpha } = req.body ?? {};
    const result = runHypothesisTest(ds.rawRows, {
      testType: testType === 'one_sample_t' || testType === 'correlation_t' ? testType : 'welch_t',
      variable: String(variable ?? ''),
      secondVariable: secondVariable ? String(secondVariable) : undefined,
      groupColumn: groupColumn ? String(groupColumn) : undefined,
      hypothesizedMean: hypothesizedMean !== undefined ? Number(hypothesizedMean) : undefined,
      alpha: alpha !== undefined ? Number(alpha) : 0.05,
    });
    recordExperiment({
      projectId: project.id,
      name: result.title,
      experimentType: 'hypothesis_test',
      datasetId: ds.id,
      datasetName: ds.originalName,
      datasetChecksum: computeRowsChecksum(ds.rawRows),
      preprocessingNotes: `Missing values skipped pairwise; α = ${result.alpha}`,
      config: { testType: result.testType, variable: result.variable, groupColumn: result.groupColumn ?? null, alpha: result.alpha },
      metrics: {
        statistic: result.statistic,
        df: result.df,
        pValue: result.pValue,
        ciLower: result.ciLower,
        ciUpper: result.ciUpper,
        significant: result.significant,
      },
      methodologyNote: result.testType,
      notes: result.plainConclusion,
    });
    logActivity(project.id, 'experiment', 'info', `Ran ${result.title} (p = ${result.pValue}).`);
    res.json(result);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to run hypothesis test.' });
  }
});

// AI Explanation of Data Analysis
app.post('/api/projects/:id/data/explain', async (req, res) => {
  const project = getProjectRow(req.params.id);
  if (!project || !project.datasetId) {
    return res.status(400).json({ error: 'Upload a dataset first to generate an AI explanation.' });
  }
  const stats = getStatsResult(project.id);
  if (!stats) return res.status(404).json({ error: 'No analysis found for this dataset.' });
  try {
    const resp = await runStructuredAgentCall<{ explanation: string }>({
      systemInstruction:
        'You are SYNORA Data Analyst. Explain the dataset profile, missing values, duplicates, outliers, top correlations, and regression findings in clear, friendly, rigorous language. NEVER invent numbers or claim causation.',
      prompt: `Research Question: ${project.question}\nRows: ${stats.rowCount}, Columns: ${stats.columnCount}, Missing: ${stats.missingTotal}, Duplicates: ${stats.duplicateCount ?? 0}, Outliers: ${stats.outlierTotal ?? 0}\nTop Correlations: ${JSON.stringify(stats.topCorrelations.slice(0, 6))}\nRegression: ${JSON.stringify(stats.regression ? { target: stats.regression.target, predictors: stats.regression.predictors, rSquared: stats.regression.rSquared, fPValue: stats.regression.fPValue } : null)}\nPreprocessing Suggestions: ${JSON.stringify(stats.preprocessingSuggestions ?? [])}`,
      schema: {
        type: 'object',
        properties: { explanation: { type: 'string' } },
        required: ['explanation'],
      },
    });
    const updated = { ...stats, aiExplanation: resp.data.explanation };
    saveStatsResult(project.id, project.datasetId, updated);
    res.json({ explanation: resp.data.explanation, providerUsed: resp.providerUsed });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Could not generate AI explanation.' });
  }
});

// Experiment Management & Reproducibility
app.get('/api/projects/:id/experiments', (req, res) => {
  res.json(listExperiments(req.params.id));
});

app.delete('/api/experiments/:expId', (req, res) => {
  deleteExperiment(req.params.expId);
  res.json({ ok: true });
});

// Smart Literature Review Synthesis
app.post('/api/literature/synthesize', async (req, res) => {
  const { projectId, query, papers } = req.body ?? {};
  const sourcePapers = Array.isArray(papers) && papers.length > 0 ? papers : projectId ? getPapers(String(projectId)) : [];
  if (sourcePapers.length === 0) {
    return res.status(400).json({ error: 'Search or retrieve at least one real paper before generating a literature review summary.' });
  }
  try {
    const digest = sourcePapers
      .slice(0, 12)
      .map(
        (p: { title: string; authors?: string[]; year?: number | null; journal?: string; abstract?: string; citedByCount?: number }, idx: number) =>
          `[${idx + 1}] ${p.title} (${(p.authors ?? []).join(', ') || 'Unknown'}, ${p.year ?? 'n.d.'}) — ${p.journal ?? ''} [citations: ${p.citedByCount ?? 0}]\nAbstract: ${String(p.abstract ?? '').slice(0, 400)}`
      )
      .join('\n\n');

    const resp = await runStructuredAgentCall<Omit<LiteratureSynthesis, 'projectId' | 'paperCount' | 'providerUsed' | 'createdAt'>>({
      systemInstruction:
        'You are the SYNORA Literature Synthesis Analyst. ONLY analyze the exact real retrieved papers supplied below. Use bracketed [n] citations matching the supplied paper numbers. NEVER invent new papers, authors, or DOIs.',
      prompt: `Research Topic / Question: ${query || 'Literature Review'}\n\nVerified Retrieved Papers:\n${digest}\n\nProduce a structured literature review synthesis covering overview, trends, key findings, agreements, contradictions, research gaps, and recommended future directions.`,
      schema: {
        type: 'object',
        properties: {
          overview: { type: 'string' },
          trends: { type: 'array', items: { type: 'string' } },
          keyFindings: { type: 'array', items: { type: 'string' } },
          agreements: { type: 'array', items: { type: 'string' } },
          contradictions: { type: 'array', items: { type: 'string' } },
          researchGaps: { type: 'array', items: { type: 'string' } },
          recommendedDirections: { type: 'array', items: { type: 'string' } },
        },
        required: ['overview', 'trends', 'keyFindings', 'agreements', 'contradictions', 'researchGaps', 'recommendedDirections'],
      },
    });

    const synthesis: LiteratureSynthesis = {
      projectId: projectId ? String(projectId) : 'adhoc',
      overview: resp.data.overview,
      trends: Array.isArray(resp.data.trends) ? resp.data.trends : [],
      keyFindings: Array.isArray(resp.data.keyFindings) ? resp.data.keyFindings : [],
      agreements: Array.isArray(resp.data.agreements) ? resp.data.agreements : [],
      contradictions: Array.isArray(resp.data.contradictions) ? resp.data.contradictions : [],
      researchGaps: Array.isArray(resp.data.researchGaps) ? resp.data.researchGaps : [],
      recommendedDirections: Array.isArray(resp.data.recommendedDirections) ? resp.data.recommendedDirections : [],
      paperCount: sourcePapers.length,
      providerUsed: resp.providerUsed,
      createdAt: new Date().toISOString(),
    };
    if (projectId) {
      saveLiteratureSynthesis(String(projectId), synthesis);
      logActivity(String(projectId), 'literature', 'success', `Generated structured literature review from ${sourcePapers.length} papers.`);
    }
    res.json(synthesis);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Unable to generate literature review summary.' });
  }
});

// Citation Verification System
app.get('/api/citations', (req, res) => {
  const projectId = req.query.projectId ? String(req.query.projectId) : null;
  res.json(listCitationChecks(projectId));
});

app.post('/api/citations/verify', async (req, res) => {
  const { projectId, paperId, title, authors, year, doi, journal } = req.body ?? {};
  if (!String(title ?? '').trim() && !String(doi ?? '').trim()) {
    return res.status(400).json({ error: 'Enter a paper title or DOI link to verify.' });
  }
  try {
    const result = await verifyAcademicCitation({
      projectId: projectId ? String(projectId) : null,
      paperId: paperId ? String(paperId) : null,
      title: String(title ?? ''),
      authors: authors ? String(authors) : undefined,
      year: year ? Number(year) : null,
      doi: doi ? String(doi) : null,
      journal: journal ? String(journal) : undefined,
    });
    const saved = saveCitationCheck(result);
    if (projectId) {
      logActivity(String(projectId), 'literature', saved.status === 'verified' ? 'success' : 'info', `Citation check (${saved.status}): "${saved.inputTitle.slice(0, 60)}"`);
    }
    res.json(saved);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Citation verification service error.' });
  }
});

app.post('/api/projects/:id/citations/verify-all', async (req, res) => {
  const papers = getPapers(req.params.id);
  if (papers.length === 0) {
    return res.status(400).json({ error: 'No saved papers in this project to verify yet.' });
  }
  try {
    const results = [];
    for (const p of papers.slice(0, 12)) {
      const checked = await verifyAcademicCitation({
        projectId: req.params.id,
        paperId: p.id,
        title: p.title,
        authors: p.authors.join(', '),
        year: p.year,
        doi: p.doi,
        journal: p.journal,
      });
      results.push(saveCitationCheck(checked));
    }
    const verifiedCount = results.filter((r) => r.status === 'verified').length;
    logActivity(req.params.id, 'critic', 'success', `Verified ${verifiedCount} of ${results.length} saved references against CrossRef/OpenAlex.`);
    res.json(results);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Bulk citation verification failed.' });
  }
});

// AI Research Methodology Generator
app.get('/api/methodologies', (_req, res) => {
  res.json(listMethodologies());
});

app.post('/api/methodology/generate', async (req, res) => {
  const { projectId, topic, problemStatement, researchQuestion, field } = req.body ?? {};
  const q = String(researchQuestion ?? topic ?? '').trim();
  if (!q) {
    return res.status(400).json({ error: 'Please provide a research topic or question.' });
  }
  try {
    const stats = projectId ? getStatsResult(String(projectId)) : null;
    const resp = await runStructuredAgentCall<Omit<ResearchMethodology, 'id' | 'projectId' | 'providerUsed' | 'createdAt' | 'updatedAt'>>({
      systemInstruction:
        'You are the SYNORA Research Methodology Architect. Design rigorous, practical, reproducible scientific methodologies tailored to the user’s research question. Clearly explain why each recommended method and statistical test is suitable. Do not invent fake datasets or citations.',
      prompt: `Topic: ${topic || q}\nProblem Statement: ${problemStatement || 'Not provided'}\nResearch Question: ${q}\nField: ${field || 'General Science'}\nExisting Dataset Context: ${stats ? `Yes (${stats.rowCount} rows, columns: ${stats.numericColumns.concat(stats.categoricalColumns).join(', ')})` : 'No dataset uploaded yet'}`,
      schema: {
        type: 'object',
        properties: {
          topic: { type: 'string' },
          problemStatement: { type: 'string' },
          researchQuestion: { type: 'string' },
          field: { type: 'string' },
          objectives: { type: 'array', items: { type: 'string' } },
          hypotheses: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                type: { type: 'string' },
                statement: { type: 'string' },
                testApproach: { type: 'string' },
              },
              required: ['type', 'statement', 'testApproach'],
            },
          },
          recommendedMethod: { type: 'string' },
          methodJustification: { type: 'string' },
          experimentalDesign: {
            type: 'object',
            properties: {
              designType: { type: 'string' },
              independentVariables: { type: 'array', items: { type: 'string' } },
              dependentVariables: { type: 'array', items: { type: 'string' } },
              controlVariables: { type: 'array', items: { type: 'string' } },
              samplingStrategy: { type: 'string' },
              sampleSizeGuidance: { type: 'string' },
            },
            required: ['designType', 'independentVariables', 'dependentVariables', 'controlVariables', 'samplingStrategy', 'sampleSizeGuidance'],
          },
          dataSourcesAndCollection: { type: 'array', items: { type: 'string' } },
          statisticalTechniques: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                technique: { type: 'string' },
                purpose: { type: 'string' },
                whySuitable: { type: 'string' },
              },
              required: ['technique', 'purpose', 'whySuitable'],
            },
          },
          workflowSteps: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                step: { type: 'integer' },
                title: { type: 'string' },
                description: { type: 'string' },
                expectedOutput: { type: 'string' },
              },
              required: ['step', 'title', 'description', 'expectedOutput'],
            },
          },
          validityAndReliability: { type: 'array', items: { type: 'string' } },
          ethicsAndLimitations: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'topic',
          'problemStatement',
          'researchQuestion',
          'field',
          'objectives',
          'hypotheses',
          'recommendedMethod',
          'methodJustification',
          'experimentalDesign',
          'dataSourcesAndCollection',
          'statisticalTechniques',
          'workflowSteps',
          'validityAndReliability',
          'ethicsAndLimitations',
        ],
      },
    });
    const saved = saveMethodology(projectId ? String(projectId) : null, {
      ...resp.data,
      projectId: projectId ? String(projectId) : null,
      providerUsed: resp.providerUsed,
    });
    if (projectId) {
      logActivity(String(projectId), 'lead', 'success', `Generated research methodology: ${saved.recommendedMethod}`);
    }
    res.json(saved);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Unable to generate methodology.' });
  }
});

app.put('/api/projects/:id/methodology', (req, res) => {
  const body = req.body as Omit<ResearchMethodology, 'id' | 'createdAt' | 'updatedAt'>;
  if (!body || !body.researchQuestion) {
    return res.status(400).json({ error: 'Methodology content is required.' });
  }
  const saved = saveMethodology(req.params.id, { ...body, providerUsed: body.providerUsed || 'user-edited' });
  logActivity(req.params.id, 'lead', 'info', 'Saved custom edits to research methodology.');
  res.json(saved);
});

// IEEE-Formatted Research Paper Generator
app.post('/api/projects/:id/ieee-paper/generate', async (req, res) => {
  const project = getProjectRow(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  const settings = getSettings();
  const papers = getPapers(project.id);
  const stats = getStatsResult(project.id);
  const checks = listCitationChecks(project.id);
  const verifiedCount = checks.filter((c) => c.status === 'verified').length;

  const ieeeRefs =
    papers.length > 0
      ? papers
          .map((p, i) =>
            formatIeeeCitation(
              { authors: p.authors, title: p.title, journal: p.journal, year: p.year, doi: p.doi, url: p.url },
              i + 1
            )
          )
          .join('\n')
      : 'No external verified references have been retrieved for this project yet.';

  try {
    const resp = await runStructuredAgentCall<IeeePaperSections>({
      systemInstruction:
        'You are an IEEE-style academic research paper writer inside SYNORA. Generate clear, formal, scholarly sections strictly grounded in the real retrieved references and real computed statistics supplied below. Use bracketed IEEE citations like [1], [2] ONLY for supplied references. NEVER fabricate data, experiments, p-values, papers, authors, or DOIs.',
      prompt: `Title: ${project.title}\nQuestion: ${project.question}\nField: ${project.field}\nObjectives: ${project.objectives}\nDescription: ${project.description}\nReal Statistics: ${stats ? JSON.stringify({ rowCount: stats.rowCount, missingTotal: stats.missingTotal, topCorrelations: stats.topCorrelations.slice(0, 5), regression: stats.regression ? { target: stats.regression.target, predictors: stats.regression.predictors, rSquared: stats.regression.rSquared, adjRSquared: stats.regression.adjRSquared, fStat: stats.regression.fStat, fPValue: stats.regression.fPValue, rmse: stats.regression.rmse, n: stats.regression.n, coefficients: stats.regression.coefficients } : null }) : 'No quantitative dataset uploaded (literature synthesis study).'}\nReal IEEE References (use verbatim in references section):\n${ieeeRefs}`,
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          abstract: { type: 'string' },
          keywords: { type: 'string' },
          introduction: { type: 'string' },
          problemStatement: { type: 'string' },
          literatureReview: { type: 'string' },
          researchObjectives: { type: 'string' },
          researchMethodology: { type: 'string' },
          experimentalSetup: { type: 'string' },
          resultsAndDiscussion: { type: 'string' },
          conclusion: { type: 'string' },
          futureScope: { type: 'string' },
          references: { type: 'string' },
        },
        required: [
          'title',
          'abstract',
          'keywords',
          'introduction',
          'problemStatement',
          'literatureReview',
          'researchObjectives',
          'researchMethodology',
          'experimentalSetup',
          'resultsAndDiscussion',
          'conclusion',
          'futureScope',
          'references',
        ],
      },
      thinkingLevel: 'medium',
    });

    const d = resp.data ?? ({} as Partial<IeeePaperSections>);
    const sections: IeeePaperSections = {
      title: String(d.title ?? project.title),
      abstract: String(d.abstract ?? ''),
      keywords: String(d.keywords ?? project.field),
      introduction: String(d.introduction ?? ''),
      problemStatement: String(d.problemStatement ?? ''),
      literatureReview: String(d.literatureReview ?? ''),
      researchObjectives: String(d.researchObjectives ?? project.objectives),
      researchMethodology: String(d.researchMethodology ?? ''),
      experimentalSetup: String(d.experimentalSetup ?? ''),
      resultsAndDiscussion: String(d.resultsAndDiscussion ?? ''),
      conclusion: String(d.conclusion ?? ''),
      futureScope: String(d.futureScope ?? ''),
      references: ieeeRefs,
    };

    const saved = saveIeeePaper({
      projectId: project.id,
      title: sections.title,
      authorsLine: String(req.body?.authorsLine || settings.researcherName),
      affiliation: String(req.body?.affiliation || settings.institution),
      sections,
      citationCount: papers.length,
      verifiedCitationCount: verifiedCount,
      providerUsed: resp.providerUsed,
    });
    logActivity(project.id, 'report', 'success', `Generated IEEE-formatted research paper "${saved.title}".`);
    res.json(saved);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Unable to generate IEEE research paper.' });
  }
});

app.put('/api/projects/:id/ieee-paper', (req, res) => {
  const project = getProjectRow(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found.' });
  const { title, authorsLine, affiliation, sections, citationCount, verifiedCitationCount } = req.body ?? {};
  if (!sections) return res.status(400).json({ error: 'Paper sections are required.' });
  const saved = saveIeeePaper({
    projectId: project.id,
    title: String(title || project.title),
    authorsLine: String(authorsLine ?? ''),
    affiliation: String(affiliation ?? ''),
    sections,
    citationCount: Number(citationCount ?? 0),
    verifiedCitationCount: Number(verifiedCitationCount ?? 0),
    providerUsed: 'user-edited',
  });
  logActivity(project.id, 'report', 'info', 'Saved custom edits to IEEE research paper.');
  res.json(saved);
});

// Direct Scientific Papers Search
app.get('/api/papers', (_req, res) => {
  res.json(getAllPapers());
});

app.post('/api/papers/search', async (req, res) => {
  const query = String(req.body?.query ?? '').trim();
  if (!query) {
    return res.status(400).json({ error: 'Please enter a topic or research question to search.' });
  }
  try {
    const result = await searchScientificPapers(query, 8);
    res.json(result);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Unable to reach scientific literature services right now.',
    });
  }
});

// Reports
app.get('/api/reports', (_req, res) => {
  res.json(listReports());
});

app.get('/api/projects/:id/report', (req, res) => {
  const report = getReport(req.params.id);
  if (!report) {
    return res.status(404).json({ error: 'No report generated for this project yet.' });
  }
  res.json(report);
});

app.put('/api/projects/:id/report', (req, res) => {
  const project = getProjectRow(req.params.id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found.' });
  }
  const { title, sections } = req.body as { title?: string; sections?: ResearchReportSections };
  if (!sections) {
    return res.status(400).json({ error: 'Report sections are required.' });
  }
  const saved = saveReport(project.id, title || project.title, sections, 'user-edited');
  logActivity(project.id, 'report', 'info', `Saved edits to report "${saved.title}".`);
  res.json(saved);
});

app.get('/api/projects/:id/stats', (req, res) => {
  const stats = getStatsResult(req.params.id);
  res.json(stats);
});

async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SYNORA server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SYNORA server:', err);
  process.exit(1);
});
