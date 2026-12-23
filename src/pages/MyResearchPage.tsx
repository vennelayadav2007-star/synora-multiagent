import { useState } from 'react';
import { Search, Plus, Trash2, ArrowRight, FolderKanban } from 'lucide-react';
import { getProjectStatusText } from '../components/AgentIcon';
import type { ProjectStatus, ResearchProject } from '../types';
import type { NavRoute } from './HomeDashboard';

interface MyResearchPageProps {
  projects: ResearchProject[];
  onNavigate: (route: NavRoute) => void;
  onOpenProject: (project: ResearchProject, route?: NavRoute) => void;
  onDeleteProject: (id: string) => void;
}

const FILTERS: { key: 'all' | ProjectStatus; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'running', label: 'In Progress' },
  { key: 'completed', label: 'Completed' },
  { key: 'draft', label: 'Draft' },
  { key: 'failed', label: 'Needs Attention' },
];

export function MyResearchPage({ projects, onNavigate, onOpenProject, onDeleteProject }: MyResearchPageProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | ProjectStatus>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = projects.filter((p) => {
    const matchFilter = filter === 'all' || p.status === filter;
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.question.toLowerCase().includes(q) ||
      p.field.toLowerCase().includes(q);
    return matchFilter && matchQuery;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#344256]">My Research</h1>
          <p className="text-sm text-[#627084] mt-1">
            Reopen any previous project, inspect findings, or continue editing your reports.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('new')}
          className="inline-flex items-center gap-2 rounded-xl bg-[#648DE5] hover:bg-[#4F78D3] text-white px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap self-start"
        >
          <Plus className="w-4 h-4" />
          New Research
        </button>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#EEF2F9] overflow-x-auto">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                filter === f.key ? 'bg-white text-[#344256] shadow-sm' : 'text-[#627084] hover:text-[#344256]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-[#7B8798] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects..."
            className="w-full rounded-xl border border-[#E8EDF5] bg-white pl-9 pr-3 py-2 text-sm text-[#344256] placeholder:text-[#8E9AAE] focus:outline-none focus:border-[#648DE5]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="synora-card p-10 text-center">
          <div className="w-12 h-12 rounded-2xl bg-[#E8F0FF] text-[#648DE5] flex items-center justify-center mx-auto mb-3">
            <FolderKanban className="w-6 h-6" />
          </div>
          <h2 className="font-display text-base font-semibold text-[#344256]">
            {projects.length === 0 ? 'Your research library is empty' : 'No matching projects found'}
          </h2>
          <p className="text-xs text-[#627084] mt-1">
            {projects.length === 0
              ? 'Start a new project to build your saved history in SQLite.'
              : 'Try clearing your search or choosing a different status filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((project) => {
            const st = getProjectStatusText(project.status);
            return (
              <div key={project.id} className="synora-card synora-card-hover p-5 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="font-display text-base font-semibold text-[#344256] truncate">
                        {project.title}
                      </h2>
                      <p className="text-xs text-[#627084] mt-1 line-clamp-2">{project.question}</p>
                    </div>
                    <span className={`text-xs font-semibold whitespace-nowrap shrink-0 ${st.colorClass}`}>
                      {st.label}
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[#7B8798]">
                    <span>{project.field}</span>
                    <span aria-hidden="true">·</span>
                    <span>{project.datasetName ? project.datasetName : 'Literature-only'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{project.paperCount ?? 0} papers</span>
                    <span aria-hidden="true">·</span>
                    <span>{new Date(project.updatedAt).toLocaleDateString()}</span>
                  </div>

                  <div className="mt-4">
                    <div className="flex items-center justify-between text-[11px] text-[#627084] mb-1">
                      <span>{project.currentStage}</span>
                      <span className="font-mono tabular-nums">{project.progress}%</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[#E8EDF5] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${project.progress}%`,
                          backgroundColor:
                            project.status === 'completed'
                              ? '#48AFA0'
                              : project.status === 'failed'
                              ? '#E07A7A'
                              : '#648DE5',
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#EEF2F8] flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenProject(project, project.status === 'running' ? 'experiments' : 'team')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8F0FF] hover:bg-[#D8E5FE] text-[#3A5BA0] px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Open Workflow
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                    {project.hasReport && (
                      <button
                        type="button"
                        onClick={() => onOpenProject(project, 'reports')}
                        className="rounded-lg bg-[#DDF5ED] hover:bg-[#CBECE1] text-[#27766A] px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
                      >
                        View Report
                      </button>
                    )}
                  </div>

                  {confirmDeleteId === project.id ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteProject(project.id);
                          setConfirmDeleteId(null);
                        }}
                        className="text-xs font-semibold text-white bg-[#D94F4F] px-2.5 py-1 rounded-lg cursor-pointer"
                      >
                        Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-xs text-[#627084] px-2 py-1 cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(project.id)}
                      className="p-1.5 rounded-lg text-[#7B8798] hover:text-[#B42318] hover:bg-[#FEECEB] transition-colors cursor-pointer"
                      title="Delete project"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
