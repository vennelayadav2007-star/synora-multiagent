import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import type {
  ActivityEvent,
  AgentHistoryEntry,
  AgentId,
  AgentRun,
  AgentStatus,
  CitationVerificationRecord,
  DashboardSummary,
  DatasetMetadata,
  ExperimentRecord,
  IeeePaper,
  IeeePaperSections,
  LiteratureSynthesis,
  ProjectDetailResponse,
  ProjectStatus,
  ResearchMethodology,
  ResearchProject,
  ResearchReport,
  ResearchReportSections,
  ScientificPaper,
  StatsAnalysisResult,
  UserSettings,
} from '../src/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');
fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export const DB_PATH = path.resolve(DATA_DIR, 'synora.db');
export { UPLOAD_DIR };

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    question TEXT NOT NULL,
    description TEXT DEFAULT '',
    field TEXT DEFAULT 'General Science',
    objectives TEXT DEFAULT '',
    workflow_mode TEXT DEFAULT 'full',
    status TEXT DEFAULT 'draft',
    progress INTEGER DEFAULT 0,
    current_stage TEXT DEFAULT 'Ready to start',
    active_agent TEXT,
    revision_count INTEGER DEFAULT 0,
    dataset_id TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS datasets (
    id TEXT PRIMARY KEY,
    project_id TEXT,
    filename TEXT NOT NULL,
    original_name TEXT NOT NULL,
    file_type TEXT NOT NULL,
    size_bytes INTEGER NOT NULL,
    row_count INTEGER NOT NULL,
    column_count INTEGER NOT NULL,
    missing_total INTEGER NOT NULL,
    columns_json TEXT NOT NULL,
    preview_json TEXT NOT NULL,
    rows_json TEXT NOT NULL,
    is_sample INTEGER DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS stats_results (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    dataset_id TEXT NOT NULL,
    result_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS agent_runs (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    agent_id TEXT NOT NULL,
    status TEXT NOT NULL,
    attempt INTEGER DEFAULT 1,
    summary TEXT DEFAULT '',
    output_json TEXT,
    error_message TEXT,
    started_at TEXT,
    completed_at TEXT,
    provider_used TEXT DEFAULT 'pending'
  );

  CREATE TABLE IF NOT EXISTS papers (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    title TEXT NOT NULL,
    authors_json TEXT NOT NULL,
    year INTEGER,
    journal TEXT DEFAULT '',
    abstract TEXT DEFAULT '',
    source TEXT NOT NULL,
    doi TEXT,
    url TEXT,
    cited_by_count INTEGER DEFAULT 0,
    relevance_score REAL DEFAULT 0,
    ai_summary TEXT DEFAULT '',
    evidence_type TEXT DEFAULT 'retrieved'
  );

  CREATE TABLE IF NOT EXISTS reports (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    sections_json TEXT NOT NULL,
    provider_used TEXT DEFAULT 'gemini-helium',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS activity_logs (
    id TEXT PRIMARY KEY,
    project_id TEXT,
    agent_id TEXT,
    level TEXT DEFAULT 'info',
    message TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS literature_syntheses (
    project_id TEXT PRIMARY KEY,
    data_json TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS citation_checks (
    id TEXT PRIMARY KEY,
    project_id TEXT,
    paper_id TEXT,
    input_title TEXT NOT NULL,
    input_authors TEXT DEFAULT '',
    input_year INTEGER,
    input_doi TEXT,
    input_journal TEXT DEFAULT '',
    status TEXT NOT NULL,
    confidence_score REAL DEFAULT 0,
    source_checked TEXT DEFAULT '',
    matched_title TEXT,
    matched_authors_json TEXT DEFAULT '[]',
    matched_year INTEGER,
    matched_journal TEXT,
    matched_doi TEXT,
    matched_url TEXT,
    issues_json TEXT DEFAULT '[]',
    ieee_citation TEXT NOT NULL,
    checked_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS methodologies (
    id TEXT PRIMARY KEY,
    project_id TEXT UNIQUE,
    data_json TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ieee_papers (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    authors_line TEXT DEFAULT '',
    affiliation TEXT DEFAULT '',
    sections_json TEXT NOT NULL,
    citation_count INTEGER DEFAULT 0,
    verified_citation_count INTEGER DEFAULT 0,
    provider_used TEXT DEFAULT 'gemini-helium',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS agent_history (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    agent_id TEXT NOT NULL,
    status TEXT NOT NULL,
    attempt INTEGER DEFAULT 1,
    duration_ms INTEGER,
    provider_used TEXT DEFAULT 'pending',
    summary TEXT DEFAULT '',
    error_message TEXT,
    started_at TEXT NOT NULL,
    completed_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS experiments (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    name TEXT NOT NULL,
    experiment_type TEXT NOT NULL,
    dataset_id TEXT,
    dataset_name TEXT,
    dataset_checksum TEXT,
    preprocessing_notes TEXT DEFAULT '',
    config_json TEXT NOT NULL,
    metrics_json TEXT NOT NULL,
    methodology_note TEXT DEFAULT '',
    notes TEXT DEFAULT '',
    created_at TEXT NOT NULL
  );
`);

export const DEFAULT_SETTINGS: UserSettings = {
  researcherName: 'Shanmuga Priya',
  researcherRole: 'Student Researcher',
  institution: 'University Research Lab',
  defaultField: 'Biology & Life Sciences',
  preferredLanguageLevel: 'simple',
  autoCriticRevision: true,
  includeSampleOption: true,
  sidebarCollapsed: false,
};

export function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

function mapProject(row: Record<string, unknown>): ResearchProject {
  return {
    id: String(row.id),
    title: String(row.title),
    question: String(row.question),
    description: String(row.description ?? ''),
    field: String(row.field ?? 'General Science'),
    objectives: String(row.objectives ?? ''),
    workflowMode: row.workflow_mode === 'literature_only' ? 'literature_only' : 'full',
    status: (row.status as ProjectStatus) ?? 'draft',
    progress: Number(row.progress ?? 0),
    currentStage: String(row.current_stage ?? 'Ready to start'),
    activeAgent: row.active_agent ? (String(row.active_agent) as AgentId) : null,
    revisionCount: Number(row.revision_count ?? 0),
    datasetId: row.dataset_id ? String(row.dataset_id) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
    hasDataset: Boolean(row.dataset_id),
    paperCount: Number(row.paper_count ?? 0),
    hasReport: Number(row.has_report ?? 0) > 0,
    datasetName: row.dataset_name ? String(row.dataset_name) : null,
  };
}

export function listProjects(): ResearchProject[] {
  const stmt = db.prepare(`
    SELECT p.*,
      (SELECT COUNT(*) FROM papers pa WHERE pa.project_id = p.id) AS paper_count,
      (SELECT COUNT(*) FROM reports r WHERE r.project_id = p.id) AS has_report,
      (SELECT original_name FROM datasets d WHERE d.id = p.dataset_id) AS dataset_name
    FROM projects p
    ORDER BY p.updated_at DESC
  `);
  return (stmt.all() as Record<string, unknown>[]).map(mapProject);
}

export function getProjectRow(id: string): ResearchProject | null {
  const stmt = db.prepare(`
    SELECT p.*,
      (SELECT COUNT(*) FROM papers pa WHERE pa.project_id = p.id) AS paper_count,
      (SELECT COUNT(*) FROM reports r WHERE r.project_id = p.id) AS has_report,
      (SELECT original_name FROM datasets d WHERE d.id = p.dataset_id) AS dataset_name
    FROM projects p
    WHERE p.id = ?
  `);
  const row = stmt.get(id) as Record<string, unknown> | undefined;
  return row ? mapProject(row) : null;
}

export function createProject(input: {
  title: string;
  question: string;
  description?: string;
  field?: string;
  objectives?: string;
  workflowMode?: 'full' | 'literature_only';
  datasetId?: string | null;
}): ResearchProject {
  const id = makeId('proj');
  const ts = nowIso();
  db.prepare(`
    INSERT INTO projects (
      id, title, question, description, field, objectives, workflow_mode,
      status, progress, current_stage, active_agent, revision_count, dataset_id, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, 'draft', 0, 'Ready to start', NULL, 0, ?, ?, ?)
  `).run(
    id,
    input.title.trim(),
    input.question.trim(),
    (input.description ?? '').trim(),
    (input.field ?? 'General Science').trim(),
    (input.objectives ?? '').trim(),
    input.workflowMode === 'literature_only' ? 'literature_only' : 'full',
    input.datasetId ?? null,
    ts,
    ts
  );

  if (input.datasetId) {
    db.prepare(`UPDATE datasets SET project_id = ? WHERE id = ?`).run(id, input.datasetId);
  }

  // Initialize all 7 agent runs in waiting status
  const agentIds: AgentId[] = ['lead', 'literature', 'data', 'hypothesis', 'experiment', 'critic', 'report'];
  const insertAgent = db.prepare(`
    INSERT INTO agent_runs (id, project_id, agent_id, status, attempt, summary, output_json, error_message, started_at, completed_at, provider_used)
    VALUES (?, ?, ?, 'waiting', 0, '', NULL, NULL, NULL, NULL, 'pending')
  `);
  for (const agentId of agentIds) {
    insertAgent.run(makeId('run'), id, agentId);
  }

  logActivity(id, null, 'info', `Created research project "${input.title.trim()}".`);
  return getProjectRow(id)!;
}

export function updateProjectState(
  id: string,
  patch: Partial<{
    status: ProjectStatus;
    progress: number;
    currentStage: string;
    activeAgent: AgentId | null;
    revisionCount: number;
    datasetId: string | null;
    workflowMode: 'full' | 'literature_only';
  }>
) {
  const existing = getProjectRow(id);
  if (!existing) return;
  db.prepare(`
    UPDATE projects
    SET status = ?, progress = ?, current_stage = ?, active_agent = ?, revision_count = ?, dataset_id = ?, workflow_mode = ?, updated_at = ?
    WHERE id = ?
  `).run(
    patch.status ?? existing.status,
    patch.progress ?? existing.progress,
    patch.currentStage ?? existing.currentStage,
    patch.activeAgent !== undefined ? patch.activeAgent : existing.activeAgent,
    patch.revisionCount ?? existing.revisionCount,
    patch.datasetId !== undefined ? patch.datasetId : existing.datasetId,
    patch.workflowMode ?? existing.workflowMode,
    nowIso(),
    id
  );
}

export function deleteProject(id: string) {
  db.prepare(`DELETE FROM stats_results WHERE project_id = ?`).run(id);
  db.prepare(`DELETE FROM agent_runs WHERE project_id = ?`).run(id);
  db.prepare(`DELETE FROM agent_history WHERE project_id = ?`).run(id);
  db.prepare(`DELETE FROM papers WHERE project_id = ?`).run(id);
  db.prepare(`DELETE FROM literature_syntheses WHERE project_id = ?`).run(id);
  db.prepare(`DELETE FROM citation_checks WHERE project_id = ?`).run(id);
  db.prepare(`DELETE FROM methodologies WHERE project_id = ?`).run(id);
  db.prepare(`DELETE FROM experiments WHERE project_id = ?`).run(id);
  db.prepare(`DELETE FROM reports WHERE project_id = ?`).run(id);
  db.prepare(`DELETE FROM ieee_papers WHERE project_id = ?`).run(id);
  db.prepare(`DELETE FROM activity_logs WHERE project_id = ?`).run(id);
  db.prepare(`DELETE FROM datasets WHERE project_id = ?`).run(id);
  db.prepare(`DELETE FROM projects WHERE id = ?`).run(id);
}

export function saveDataset(
  data: Omit<DatasetMetadata, 'createdAt'> & { rawRows: Record<string, string | number | null>[] }
): DatasetMetadata {
  const ts = nowIso();
  db.prepare(`
    INSERT INTO datasets (
      id, project_id, filename, original_name, file_type, size_bytes,
      row_count, column_count, missing_total, columns_json, preview_json, rows_json, is_sample, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    data.id,
    data.projectId,
    data.filename,
    data.originalName,
    data.fileType,
    data.sizeBytes,
    data.rowCount,
    data.columnCount,
    data.missingTotal,
    JSON.stringify(data.columns),
    JSON.stringify(data.previewRows),
    JSON.stringify(data.rawRows),
    data.isSample ? 1 : 0,
    ts
  );
  return {
    id: data.id,
    projectId: data.projectId,
    filename: data.filename,
    originalName: data.originalName,
    fileType: data.fileType,
    sizeBytes: data.sizeBytes,
    rowCount: data.rowCount,
    columnCount: data.columnCount,
    missingTotal: data.missingTotal,
    columns: data.columns,
    previewRows: data.previewRows,
    isSample: Boolean(data.isSample),
    createdAt: ts,
  };
}

export function getDataset(id: string): (DatasetMetadata & { rawRows: Record<string, string | number | null>[] }) | null {
  const row = db.prepare(`SELECT * FROM datasets WHERE id = ?`).get(id) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: String(row.id),
    projectId: row.project_id ? String(row.project_id) : null,
    filename: String(row.filename),
    originalName: String(row.original_name),
    fileType: String(row.file_type),
    sizeBytes: Number(row.size_bytes),
    rowCount: Number(row.row_count),
    columnCount: Number(row.column_count),
    missingTotal: Number(row.missing_total),
    columns: JSON.parse(String(row.columns_json)),
    previewRows: JSON.parse(String(row.preview_json)),
    rawRows: JSON.parse(String(row.rows_json)),
    isSample: Number(row.is_sample ?? 0) === 1,
    createdAt: String(row.created_at),
  };
}

export function saveStatsResult(projectId: string, datasetId: string, result: StatsAnalysisResult) {
  db.prepare(`DELETE FROM stats_results WHERE project_id = ?`).run(projectId);
  db.prepare(`
    INSERT INTO stats_results (id, project_id, dataset_id, result_json, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(makeId('stat'), projectId, datasetId, JSON.stringify(result), nowIso());
}

export function getStatsResult(projectId: string): StatsAnalysisResult | null {
  const row = db
    .prepare(`SELECT result_json FROM stats_results WHERE project_id = ? ORDER BY created_at DESC LIMIT 1`)
    .get(projectId) as { result_json: string } | undefined;
  return row ? JSON.parse(row.result_json) : null;
}

export function upsertAgentRun(input: {
  projectId: string;
  agentId: AgentId;
  status: AgentStatus;
  attempt?: number;
  summary?: string;
  outputJson?: Record<string, unknown> | null;
  errorMessage?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  providerUsed?: string;
}) {
  const existing = db
    .prepare(`SELECT * FROM agent_runs WHERE project_id = ? AND agent_id = ?`)
    .get(input.projectId, input.agentId) as Record<string, unknown> | undefined;

  if (!existing) {
    db.prepare(`
      INSERT INTO agent_runs (id, project_id, agent_id, status, attempt, summary, output_json, error_message, started_at, completed_at, provider_used)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      makeId('run'),
      input.projectId,
      input.agentId,
      input.status,
      input.attempt ?? 1,
      input.summary ?? '',
      input.outputJson ? JSON.stringify(input.outputJson) : null,
      input.errorMessage ?? null,
      input.startedAt ?? nowIso(),
      input.completedAt ?? null,
      input.providerUsed ?? 'gemini-helium'
    );
  } else {
    db.prepare(`
      UPDATE agent_runs
      SET status = ?, attempt = ?, summary = ?, output_json = ?, error_message = ?, started_at = ?, completed_at = ?, provider_used = ?
      WHERE id = ?
    `).run(
      input.status,
      input.attempt ?? Number(existing.attempt ?? 1),
      input.summary ?? String(existing.summary ?? ''),
      input.outputJson !== undefined
        ? input.outputJson
          ? JSON.stringify(input.outputJson)
          : null
        : existing.output_json
        ? String(existing.output_json)
        : null,
      input.errorMessage !== undefined ? input.errorMessage : existing.error_message ? String(existing.error_message) : null,
      input.startedAt !== undefined ? input.startedAt : existing.started_at ? String(existing.started_at) : null,
      input.completedAt !== undefined ? input.completedAt : existing.completed_at ? String(existing.completed_at) : null,
      input.providerUsed ?? String(existing.provider_used ?? 'pending'),
      String(existing.id)
    );
  }
}

export function getAgentRuns(projectId: string): AgentRun[] {
  const order: AgentId[] = ['lead', 'literature', 'data', 'hypothesis', 'experiment', 'critic', 'report'];
  const rows = db.prepare(`SELECT * FROM agent_runs WHERE project_id = ?`).all(projectId) as Record<string, unknown>[];
  const mapped: AgentRun[] = rows.map((row) => ({
    id: String(row.id),
    projectId: String(row.project_id),
    agentId: String(row.agent_id) as AgentId,
    status: String(row.status) as AgentStatus,
    attempt: Number(row.attempt ?? 0),
    summary: String(row.summary ?? ''),
    outputJson: row.output_json ? JSON.parse(String(row.output_json)) : null,
    errorMessage: row.error_message ? String(row.error_message) : null,
    startedAt: row.started_at ? String(row.started_at) : null,
    completedAt: row.completed_at ? String(row.completed_at) : null,
    providerUsed: String(row.provider_used ?? 'pending'),
  }));
  return mapped.sort((a, b) => order.indexOf(a.agentId) - order.indexOf(b.agentId));
}

export function replacePapers(projectId: string, papers: Omit<ScientificPaper, 'projectId'>[]) {
  db.prepare(`DELETE FROM papers WHERE project_id = ?`).run(projectId);
  const stmt = db.prepare(`
    INSERT INTO papers (
      id, project_id, title, authors_json, year, journal, abstract, source, doi, url, cited_by_count, relevance_score, ai_summary, evidence_type
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'retrieved')
  `);
  for (const p of papers) {
    stmt.run(
      p.id,
      projectId,
      p.title,
      JSON.stringify(p.authors),
      p.year,
      p.journal,
      p.abstract,
      p.source,
      p.doi,
      p.url,
      p.citedByCount,
      p.relevanceScore,
      p.aiSummary
    );
  }
}

export function getPapers(projectId: string): ScientificPaper[] {
  const rows = db
    .prepare(`SELECT * FROM papers WHERE project_id = ? ORDER BY relevance_score DESC, cited_by_count DESC`)
    .all(projectId) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    projectId: String(r.project_id),
    title: String(r.title),
    authors: JSON.parse(String(r.authors_json)),
    year: r.year !== null ? Number(r.year) : null,
    journal: String(r.journal ?? ''),
    abstract: String(r.abstract ?? ''),
    source: String(r.source),
    doi: r.doi ? String(r.doi) : null,
    url: r.url ? String(r.url) : null,
    citedByCount: Number(r.cited_by_count ?? 0),
    relevanceScore: Number(r.relevance_score ?? 0),
    aiSummary: String(r.ai_summary ?? ''),
    evidenceType: 'retrieved',
  }));
}

export function getAllPapers(): (ScientificPaper & { projectTitle: string })[] {
  const rows = db
    .prepare(`
      SELECT pa.*, p.title AS project_title
      FROM papers pa
      JOIN projects p ON p.id = pa.project_id
      ORDER BY pa.cited_by_count DESC
    `)
    .all() as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    projectId: String(r.project_id),
    projectTitle: String(r.project_title),
    title: String(r.title),
    authors: JSON.parse(String(r.authors_json)),
    year: r.year !== null ? Number(r.year) : null,
    journal: String(r.journal ?? ''),
    abstract: String(r.abstract ?? ''),
    source: String(r.source),
    doi: r.doi ? String(r.doi) : null,
    url: r.url ? String(r.url) : null,
    citedByCount: Number(r.cited_by_count ?? 0),
    relevanceScore: Number(r.relevance_score ?? 0),
    aiSummary: String(r.ai_summary ?? ''),
    evidenceType: 'retrieved',
  }));
}

export function saveReport(projectId: string, title: string, sections: ResearchReportSections, providerUsed: string): ResearchReport {
  const ts = nowIso();
  const existing = db.prepare(`SELECT id, created_at FROM reports WHERE project_id = ?`).get(projectId) as
    | { id: string; created_at: string }
    | undefined;
  const id = existing?.id ?? makeId('rep');
  const createdAt = existing?.created_at ?? ts;
  if (existing) {
    db.prepare(`
      UPDATE reports SET title = ?, sections_json = ?, provider_used = ?, updated_at = ?
      WHERE project_id = ?
    `).run(title, JSON.stringify(sections), providerUsed, ts, projectId);
  } else {
    db.prepare(`
      INSERT INTO reports (id, project_id, title, sections_json, provider_used, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(id, projectId, title, JSON.stringify(sections), providerUsed, createdAt, ts);
  }
  return { id, projectId, title, sections, providerUsed, createdAt, updatedAt: ts };
}

export function getReport(projectId: string): ResearchReport | null {
  const row = db.prepare(`SELECT * FROM reports WHERE project_id = ?`).get(projectId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    title: String(row.title),
    sections: JSON.parse(String(row.sections_json)),
    providerUsed: String(row.provider_used ?? 'gemini-helium'),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function listReports(): (ResearchReport & { projectTitle: string; projectField: string })[] {
  const rows = db
    .prepare(`
      SELECT r.*, p.title AS project_title, p.field AS project_field
      FROM reports r
      JOIN projects p ON p.id = r.project_id
      ORDER BY r.updated_at DESC
    `)
    .all() as Record<string, unknown>[];
  return rows.map((row) => ({
    id: String(row.id),
    projectId: String(row.project_id),
    projectTitle: String(row.project_title),
    projectField: String(row.project_field),
    title: String(row.title),
    sections: JSON.parse(String(row.sections_json)),
    providerUsed: String(row.provider_used ?? 'gemini-helium'),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }));
}

export function logActivity(projectId: string | null, agentId: AgentId | null, level: ActivityEvent['level'], message: string): ActivityEvent {
  const event: ActivityEvent = {
    id: makeId('act'),
    projectId,
    agentId,
    level,
    message,
    createdAt: nowIso(),
  };
  db.prepare(`
    INSERT INTO activity_logs (id, project_id, agent_id, level, message, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(event.id, event.projectId, event.agentId, event.level, event.message, event.createdAt);
  return event;
}

export function getActivities(projectId?: string | null, limit = 60): ActivityEvent[] {
  const rows = projectId
    ? (db
        .prepare(`SELECT * FROM activity_logs WHERE project_id = ? ORDER BY created_at DESC LIMIT ?`)
        .all(projectId, limit) as Record<string, unknown>[])
    : (db
        .prepare(`SELECT * FROM activity_logs ORDER BY created_at DESC LIMIT ?`)
        .all(limit) as Record<string, unknown>[]);
  return rows.map((r) => ({
    id: String(r.id),
    projectId: r.project_id ? String(r.project_id) : null,
    agentId: r.agent_id ? (String(r.agent_id) as AgentId) : null,
    level: (String(r.level) as ActivityEvent['level']) ?? 'info',
    message: String(r.message),
    createdAt: String(r.created_at),
  }));
}

export function getSettings(): UserSettings {
  const row = db.prepare(`SELECT value_json FROM settings WHERE key = 'user_settings'`).get() as
    | { value_json: string }
    | undefined;
  if (!row) return { ...DEFAULT_SETTINGS };
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(row.value_json) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(patch: Partial<UserSettings>): UserSettings {
  const merged = { ...getSettings(), ...patch };
  db.prepare(`
    INSERT INTO settings (key, value_json) VALUES ('user_settings', ?)
    ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json
  `).run(JSON.stringify(merged));
  return merged;
}

// --- Literature Synthesis ---
export function saveLiteratureSynthesis(projectId: string, synthesis: LiteratureSynthesis): LiteratureSynthesis {
  db.prepare(`
    INSERT INTO literature_syntheses (project_id, data_json, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(project_id) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at
  `).run(projectId, JSON.stringify(synthesis), nowIso());
  return synthesis;
}

export function getLiteratureSynthesis(projectId: string): LiteratureSynthesis | null {
  const row = db
    .prepare(`SELECT data_json FROM literature_syntheses WHERE project_id = ?`)
    .get(projectId) as { data_json: string } | undefined;
  return row ? JSON.parse(row.data_json) : null;
}

// --- Citation Verification Records ---
function mapCitation(r: Record<string, unknown>): CitationVerificationRecord {
  return {
    id: String(r.id),
    projectId: r.project_id ? String(r.project_id) : null,
    paperId: r.paper_id ? String(r.paper_id) : null,
    inputTitle: String(r.input_title),
    inputAuthors: String(r.input_authors ?? ''),
    inputYear: r.input_year !== null && r.input_year !== undefined ? Number(r.input_year) : null,
    inputDoi: r.input_doi ? String(r.input_doi) : null,
    inputJournal: String(r.input_journal ?? ''),
    status: String(r.status) as CitationVerificationRecord['status'],
    confidenceScore: Number(r.confidence_score ?? 0),
    sourceChecked: String(r.source_checked ?? ''),
    matchedTitle: r.matched_title ? String(r.matched_title) : null,
    matchedAuthors: JSON.parse(String(r.matched_authors_json ?? '[]')),
    matchedYear: r.matched_year !== null && r.matched_year !== undefined ? Number(r.matched_year) : null,
    matchedJournal: r.matched_journal ? String(r.matched_journal) : null,
    matchedDoi: r.matched_doi ? String(r.matched_doi) : null,
    matchedUrl: r.matched_url ? String(r.matched_url) : null,
    issues: JSON.parse(String(r.issues_json ?? '[]')),
    ieeeCitation: String(r.ieee_citation),
    checkedAt: String(r.checked_at),
  };
}

export function saveCitationCheck(rec: Omit<CitationVerificationRecord, 'id' | 'checkedAt'>): CitationVerificationRecord {
  const id = makeId('cit');
  const checkedAt = nowIso();
  if (rec.paperId) {
    db.prepare(`DELETE FROM citation_checks WHERE paper_id = ?`).run(rec.paperId);
  }
  db.prepare(`
    INSERT INTO citation_checks (
      id, project_id, paper_id, input_title, input_authors, input_year, input_doi, input_journal,
      status, confidence_score, source_checked, matched_title, matched_authors_json, matched_year,
      matched_journal, matched_doi, matched_url, issues_json, ieee_citation, checked_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    rec.projectId,
    rec.paperId,
    rec.inputTitle,
    rec.inputAuthors,
    rec.inputYear,
    rec.inputDoi,
    rec.inputJournal,
    rec.status,
    rec.confidenceScore,
    rec.sourceChecked,
    rec.matchedTitle,
    JSON.stringify(rec.matchedAuthors),
    rec.matchedYear,
    rec.matchedJournal,
    rec.matchedDoi,
    rec.matchedUrl,
    JSON.stringify(rec.issues),
    rec.ieeeCitation,
    checkedAt
  );
  return { ...rec, id, checkedAt };
}

export function listCitationChecks(projectId?: string | null): CitationVerificationRecord[] {
  const rows = projectId
    ? (db.prepare(`SELECT * FROM citation_checks WHERE project_id = ? ORDER BY checked_at DESC`).all(projectId) as Record<string, unknown>[])
    : (db.prepare(`SELECT * FROM citation_checks ORDER BY checked_at DESC LIMIT 80`).all() as Record<string, unknown>[]);
  return rows.map(mapCitation);
}

// --- Research Methodologies ---
export function saveMethodology(projectId: string | null, data: Omit<ResearchMethodology, 'id' | 'createdAt' | 'updatedAt'>): ResearchMethodology {
  const ts = nowIso();
  const existing = projectId
    ? (db.prepare(`SELECT id, created_at FROM methodologies WHERE project_id = ?`).get(projectId) as { id: string; created_at: string } | undefined)
    : undefined;
  const id = existing?.id ?? makeId('meth');
  const createdAt = existing?.created_at ?? ts;
  const full: ResearchMethodology = { ...data, id, projectId, createdAt, updatedAt: ts };
  if (existing && projectId) {
    db.prepare(`UPDATE methodologies SET data_json = ?, updated_at = ? WHERE project_id = ?`).run(
      JSON.stringify(full),
      ts,
      projectId
    );
  } else {
    db.prepare(`INSERT INTO methodologies (id, project_id, data_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`).run(
      id,
      projectId,
      JSON.stringify(full),
      createdAt,
      ts
    );
  }
  return full;
}

export function getMethodology(projectId: string): ResearchMethodology | null {
  const row = db.prepare(`SELECT data_json FROM methodologies WHERE project_id = ?`).get(projectId) as
    | { data_json: string }
    | undefined;
  return row ? JSON.parse(row.data_json) : null;
}

export function listMethodologies(): ResearchMethodology[] {
  const rows = db.prepare(`SELECT data_json FROM methodologies ORDER BY updated_at DESC LIMIT 30`).all() as { data_json: string }[];
  return rows.map((r) => JSON.parse(r.data_json));
}

// --- IEEE Research Papers ---
export function saveIeeePaper(input: {
  projectId: string;
  title: string;
  authorsLine: string;
  affiliation: string;
  sections: IeeePaperSections;
  citationCount: number;
  verifiedCitationCount: number;
  providerUsed: string;
}): IeeePaper {
  const ts = nowIso();
  const existing = db.prepare(`SELECT id, created_at FROM ieee_papers WHERE project_id = ?`).get(input.projectId) as
    | { id: string; created_at: string }
    | undefined;
  const id = existing?.id ?? makeId('ieee');
  const createdAt = existing?.created_at ?? ts;
  if (existing) {
    db.prepare(`
      UPDATE ieee_papers
      SET title = ?, authors_line = ?, affiliation = ?, sections_json = ?, citation_count = ?, verified_citation_count = ?, provider_used = ?, updated_at = ?
      WHERE project_id = ?
    `).run(
      input.title,
      input.authorsLine,
      input.affiliation,
      JSON.stringify(input.sections),
      input.citationCount,
      input.verifiedCitationCount,
      input.providerUsed,
      ts,
      input.projectId
    );
  } else {
    db.prepare(`
      INSERT INTO ieee_papers (id, project_id, title, authors_line, affiliation, sections_json, citation_count, verified_citation_count, provider_used, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id,
      input.projectId,
      input.title,
      input.authorsLine,
      input.affiliation,
      JSON.stringify(input.sections),
      input.citationCount,
      input.verifiedCitationCount,
      input.providerUsed,
      createdAt,
      ts
    );
  }
  return { ...input, id, createdAt, updatedAt: ts };
}

export function getIeeePaper(projectId: string): IeeePaper | null {
  const row = db.prepare(`SELECT * FROM ieee_papers WHERE project_id = ?`).get(projectId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return {
    id: String(row.id),
    projectId: String(row.project_id),
    title: String(row.title),
    authorsLine: String(row.authors_line ?? ''),
    affiliation: String(row.affiliation ?? ''),
    sections: JSON.parse(String(row.sections_json)),
    citationCount: Number(row.citation_count ?? 0),
    verifiedCitationCount: Number(row.verified_citation_count ?? 0),
    providerUsed: String(row.provider_used ?? 'gemini-helium'),
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

// --- Agent Execution History ---
export function logAgentHistory(entry: Omit<AgentHistoryEntry, 'id'>): AgentHistoryEntry {
  const id = makeId('ahist');
  db.prepare(`
    INSERT INTO agent_history (
      id, project_id, agent_id, status, attempt, duration_ms, provider_used, summary, error_message, started_at, completed_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    entry.projectId,
    entry.agentId,
    entry.status,
    entry.attempt,
    entry.durationMs,
    entry.providerUsed,
    entry.summary,
    entry.errorMessage,
    entry.startedAt,
    entry.completedAt
  );
  return { ...entry, id };
}

export function getAgentHistory(projectId: string, limit = 50): AgentHistoryEntry[] {
  const rows = db
    .prepare(`SELECT * FROM agent_history WHERE project_id = ? ORDER BY completed_at DESC LIMIT ?`)
    .all(projectId, limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    projectId: String(r.project_id),
    agentId: String(r.agent_id) as AgentId,
    status: String(r.status) as AgentStatus,
    attempt: Number(r.attempt ?? 1),
    durationMs: r.duration_ms !== null && r.duration_ms !== undefined ? Number(r.duration_ms) : null,
    providerUsed: String(r.provider_used ?? 'pending'),
    summary: String(r.summary ?? ''),
    errorMessage: r.error_message ? String(r.error_message) : null,
    startedAt: String(r.started_at),
    completedAt: String(r.completed_at),
  }));
}

// --- Reproducibility Experiment History ---
export function recordExperiment(input: Omit<ExperimentRecord, 'id' | 'createdAt'>): ExperimentRecord {
  const id = makeId('exp');
  const createdAt = nowIso();
  db.prepare(`
    INSERT INTO experiments (
      id, project_id, name, experiment_type, dataset_id, dataset_name, dataset_checksum,
      preprocessing_notes, config_json, metrics_json, methodology_note, notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    input.projectId,
    input.name,
    input.experimentType,
    input.datasetId,
    input.datasetName,
    input.datasetChecksum,
    input.preprocessingNotes,
    JSON.stringify(input.config),
    JSON.stringify(input.metrics),
    input.methodologyNote,
    input.notes,
    createdAt
  );
  return { ...input, id, createdAt };
}

export function listExperiments(projectId: string): ExperimentRecord[] {
  const rows = db
    .prepare(`SELECT * FROM experiments WHERE project_id = ? ORDER BY created_at DESC LIMIT 60`)
    .all(projectId) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    projectId: String(r.project_id),
    name: String(r.name),
    experimentType: String(r.experiment_type) as ExperimentRecord['experimentType'],
    datasetId: r.dataset_id ? String(r.dataset_id) : null,
    datasetName: r.dataset_name ? String(r.dataset_name) : null,
    datasetChecksum: r.dataset_checksum ? String(r.dataset_checksum) : null,
    preprocessingNotes: String(r.preprocessing_notes ?? ''),
    config: JSON.parse(String(r.config_json ?? '{}')),
    metrics: JSON.parse(String(r.metrics_json ?? '{}')),
    methodologyNote: String(r.methodology_note ?? ''),
    notes: String(r.notes ?? ''),
    createdAt: String(r.created_at),
  }));
}

export function listRecentExperiments(limit = 6): (ExperimentRecord & { projectTitle: string })[] {
  const rows = db
    .prepare(`
      SELECT e.*, p.title AS project_title
      FROM experiments e
      JOIN projects p ON p.id = e.project_id
      ORDER BY e.created_at DESC
      LIMIT ?
    `)
    .all(limit) as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    projectId: String(r.project_id),
    projectTitle: String(r.project_title),
    name: String(r.name),
    experimentType: String(r.experiment_type) as ExperimentRecord['experimentType'],
    datasetId: r.dataset_id ? String(r.dataset_id) : null,
    datasetName: r.dataset_name ? String(r.dataset_name) : null,
    datasetChecksum: r.dataset_checksum ? String(r.dataset_checksum) : null,
    preprocessingNotes: String(r.preprocessing_notes ?? ''),
    config: JSON.parse(String(r.config_json ?? '{}')),
    metrics: JSON.parse(String(r.metrics_json ?? '{}')),
    methodologyNote: String(r.methodology_note ?? ''),
    notes: String(r.notes ?? ''),
    createdAt: String(r.created_at),
  }));
}

export function deleteExperiment(id: string) {
  db.prepare(`DELETE FROM experiments WHERE id = ?`).run(id);
}

export function getProjectDetail(projectId: string): ProjectDetailResponse | null {
  const project = getProjectRow(projectId);
  if (!project) return null;
  let dataset: DatasetMetadata | null = null;
  if (project.datasetId) {
    const raw = getDataset(project.datasetId);
    if (raw) {
      const { rawRows: _rawRows, ...meta } = raw;
      dataset = meta;
    }
  }
  const citations = listCitationChecks(projectId);
  const paperStatusMap = new Map(citations.filter((c) => c.paperId).map((c) => [c.paperId!, c.status]));
  const papers = getPapers(projectId).map((p) => ({
    ...p,
    verificationStatus: paperStatusMap.get(p.id),
  }));

  return {
    project,
    dataset,
    stats: getStatsResult(projectId),
    agentRuns: getAgentRuns(projectId),
    agentHistory: getAgentHistory(projectId, 60),
    papers,
    literatureSynthesis: getLiteratureSynthesis(projectId),
    citations,
    methodology: getMethodology(projectId),
    experiments: listExperiments(projectId),
    report: getReport(projectId),
    ieeePaper: getIeeePaper(projectId),
    activities: getActivities(projectId, 100),
  };
}

export function getDashboardSummary(): DashboardSummary {
  const projects = listProjects();
  const completedProjects = projects.filter((p) => p.status === 'completed').length;
  const activeProjects = projects.filter((p) => p.status === 'running' || p.status === 'needs_review').length;
  const reportsGenerated = (db.prepare(`SELECT COUNT(*) AS c FROM reports`).get() as { c: number }).c;
  const activeAgentsCount = (
    db.prepare(`SELECT COUNT(*) AS c FROM agent_runs WHERE status = 'working'`).get() as { c: number }
  ).c;
  const totalPapersSaved = (db.prepare(`SELECT COUNT(*) AS c FROM papers`).get() as { c: number }).c;
  const verifiedCitationsCount = (
    db.prepare(`SELECT COUNT(*) AS c FROM citation_checks WHERE status = 'verified'`).get() as { c: number }
  ).c;
  const experimentsCount = (db.prepare(`SELECT COUNT(*) AS c FROM experiments`).get() as { c: number }).c;
  const methodologiesCount = (db.prepare(`SELECT COUNT(*) AS c FROM methodologies`).get() as { c: number }).c;
  const datasetsCount = (db.prepare(`SELECT COUNT(*) AS c FROM datasets`).get() as { c: number }).c;

  const fieldMap = new Map<string, number>();
  for (const p of projects) {
    fieldMap.set(p.field, (fieldMap.get(p.field) ?? 0) + 1);
  }
  const projectsByField = Array.from(fieldMap.entries()).map(([field, count]) => ({ field, count }));

  const draft = projects.filter((p) => p.status === 'draft').length;
  const running = projects.filter((p) => p.status === 'running').length;
  const review = projects.filter((p) => p.status === 'needs_review').length;
  const failed = projects.filter((p) => p.status === 'failed').length;

  const statusBreakdown = [
    { name: 'Completed', value: completedProjects, color: '#48AFA0' },
    { name: 'In Progress', value: running, color: '#648DE5' },
    { name: 'Needs Review', value: review, color: '#F0A265' },
    { name: 'Draft', value: draft, color: '#B4C6EA' },
    { name: 'Failed', value: failed, color: '#E07A7A' },
  ].filter((item) => item.value > 0);

  return {
    totalProjects: projects.length,
    activeProjects,
    completedProjects,
    activeAgentsCount,
    reportsGenerated,
    totalPapersSaved,
    verifiedCitationsCount,
    experimentsCount,
    methodologiesCount,
    datasetsCount,
    recentProjects: projects.slice(0, 6),
    ongoingProjects: projects.filter((p) => p.status === 'running' || p.status === 'needs_review' || p.status === 'draft').slice(0, 4),
    recentExperiments: listRecentExperiments(5),
    recentActivities: getActivities(null, 12),
    projectsByField,
    statusBreakdown,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
  };
}

