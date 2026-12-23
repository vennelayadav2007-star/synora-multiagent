import { motion } from 'framer-motion';
import {
  ArrowRight,
  FolderKanban,
  CheckCircle2,
  Cpu,
  FileText,
  Plus,
  BookOpen,
  BarChart3,
  Users,
  Clock,
  Compass,
  ShieldCheck,
  FlaskConical,
  Database,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { getProjectStatusText } from '../components/AgentIcon';
import type { DashboardSummary, ResearchProject } from '../types';

export type NavRoute =
  | 'home'
  | 'new'
  | 'projects'
  | 'team'
  | 'papers'
  | 'methodology'
  | 'data'
  | 'experiments'
  | 'citations'
  | 'results'
  | 'reports'
  | 'settings';

interface HomeDashboardProps {
  summary: DashboardSummary | null;
  loading: boolean;
  onNavigate: (route: NavRoute) => void;
  onOpenProject: (project: ResearchProject, targetRoute?: NavRoute) => void;
}

const HERO_IMG = '/src/assets/images/synora_hero_lab_1797844897438.jpg';

function formatRelative(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function HomeDashboard({ summary, loading, onNavigate, onOpenProject }: HomeDashboardProps) {
  const stats = [
    {
      label: 'Total Research Projects',
      value: summary?.totalProjects ?? 0,
      hint: `${summary?.activeProjects ?? 0} active now`,
      icon: FolderKanban,
      bg: '#D5E4FF',
      cardBg: 'linear-gradient(135deg, rgba(229, 238, 255, 0.94) 0%, rgba(242, 246, 255, 0.92) 100%)',
      borderColor: '#C9DAFA',
      color: '#3A5BA0',
    },
    {
      label: 'Completed Research',
      value: summary?.completedProjects ?? 0,
      hint: 'All 7 agents finished',
      icon: CheckCircle2,
      bg: '#C8EFE2',
      cardBg: 'linear-gradient(135deg, rgba(221, 245, 237, 0.94) 0%, rgba(238, 251, 247, 0.92) 100%)',
      borderColor: '#BBE6D7',
      color: '#27766A',
    },
    {
      label: 'Active AI Agents',
      value: summary?.activeAgentsCount ?? 0,
      hint: 'Working right now',
      icon: Cpu,
      bg: '#E0D6FE',
      cardBg: 'linear-gradient(135deg, rgba(238, 233, 255, 0.94) 0%, rgba(247, 244, 255, 0.92) 100%)',
      borderColor: '#D6CCFA',
      color: '#5B4A9E',
    },
    {
      label: 'Reports Generated',
      value: summary?.reportsGenerated ?? 0,
      hint: 'Ready to view or export',
      icon: FileText,
      bg: '#FFE1C6',
      cardBg: 'linear-gradient(135deg, rgba(255, 239, 224, 0.94) 0%, rgba(255, 248, 241, 0.92) 100%)',
      borderColor: '#F5D6B8',
      color: '#9A5420',
    },
  ];

  const hasProjects = (summary?.totalProjects ?? 0) > 0;

  return (
    <div className="space-y-6">
      {/* Welcoming Hero Banner with Generated Lab Studio Illustration */}
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        className="synora-card relative overflow-hidden"
        style={{
          background:
            'linear-gradient(125deg, rgba(238, 231, 255, 0.94) 0%, rgba(232, 241, 255, 0.92) 56%, rgba(255, 239, 227, 0.90) 100%)',
          borderColor: '#D8CEFA',
        }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 xl:col-span-6 p-7 sm:p-10 xl:px-12 xl:py-12 relative z-10 flex flex-col justify-center">
            <p className="text-xs sm:text-sm font-medium italic tracking-wide text-[#5B77C7] mb-2">
              Research Smarter. Discover Better.
            </p>
            <h1 className="font-display text-3xl sm:text-5xl xl:text-[54px] font-bold tracking-tight text-[#344256] leading-[1.1] [text-wrap:balance]">
              Welcome to <span className="synora-brand-text whitespace-nowrap pr-1">SYNORA!</span>
            </h1>
            <p className="mt-3.5 text-[15px] sm:text-base leading-relaxed text-[#526074] max-w-2xl">
              Your AI research team is ready to help you explore ideas, understand data and discover
              meaningful results.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate('new')}
                className="synora-glow-opt inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#648DE5] to-[#8774DE] hover:from-[#547DD6] hover:to-[#7864D2] text-white px-6 py-3 text-sm font-semibold shadow-sm cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Start New Research
              </button>
              <button
                type="button"
                onClick={() => onNavigate('team')}
                className="synora-glow-opt inline-flex items-center gap-2 rounded-xl bg-[#FFFFFF]/70 hover:bg-[#FFFFFF]/90 border border-[#D8CEFA] text-[#344256] px-5 py-3 text-sm font-medium cursor-pointer whitespace-nowrap"
              >
                Meet the 7 AI Agents
                <ArrowRight className="w-4 h-4 text-[#648DE5]" />
              </button>
            </div>
          </div>
          <div className="lg:col-span-5 xl:col-span-6 relative min-h-[220px] lg:min-h-[290px] bg-gradient-to-br from-[#EDE8FF] via-[#E8F0FF]/70 to-[#FFEFE3]/70">
            <img
              src={HERO_IMG}
              alt="Clean modern scientific research desk with charts and botanical plant"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center mix-blend-multiply opacity-95"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = 'none';
              }}
            />
            <div className="hidden lg:block absolute inset-y-0 left-0 w-28 bg-gradient-to-r from-[#EAE4FE] to-transparent pointer-events-none" />
          </div>
        </div>
      </motion.section>

      {/* 4 Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {stats.map((item, idx) => {
          const Icon = item.icon;
          return (
            <motion.div
              key={item.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.05 * idx, ease: [0.16, 1, 0.3, 1] }}
              className="synora-stat-card rounded-[20px] border p-5 sm:p-6 flex items-start justify-between gap-4 shadow-[0_8px_22px_-12px_rgba(100,141,229,0.2)] backdrop-blur-md"
              style={{ background: item.cardBg, borderColor: item.borderColor }}
            >
              <div>
                <p className="text-xs font-medium text-[#627084]">{item.label}</p>
                <p className="mt-2 font-display text-3xl xl:text-4xl font-bold text-[#344256] tabular-nums">
                  {loading ? '—' : item.value}
                </p>
                <p className="mt-1 text-xs text-[#7B8798]">{item.hint}</p>
              </div>
              <div
                className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: item.bg, color: item.color }}
              >
                <Icon className="w-5 h-5" />
              </div>
            </motion.div>
          );
        })}
      </section>

      {/* Full-Width Horizontal Quick Actions Strip */}
      <section className="synora-card p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 mb-4">
          <h2 className="font-display text-lg font-semibold text-[#344256]">Quick Actions</h2>
          <p className="text-xs text-[#627084]">Jump straight into any part of your research.</p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          {[
            { label: 'New Research', sub: 'Guided project', route: 'new' as NavRoute, icon: Plus, bg: '#E8F0FF', fg: '#3A5BA0' },
            { label: 'Literature', sub: 'Search & review', route: 'papers' as NavRoute, icon: BookOpen, bg: '#EEE9FF', fg: '#5B4A9E' },
            { label: 'Methodology', sub: 'Design workflow', route: 'methodology' as NavRoute, icon: Compass, bg: '#E8F0FF', fg: '#3A5BA0' },
            { label: 'Analyze Data', sub: 'CSV / Excel stats', route: 'data' as NavRoute, icon: BarChart3, bg: '#DDF5ED', fg: '#27766A' },
            { label: 'Citations', sub: 'Verify DOIs', route: 'citations' as NavRoute, icon: ShieldCheck, bg: '#DDF5ED', fg: '#27766A' },
            { label: 'AI Team Flow', sub: '7 live agents', route: 'team' as NavRoute, icon: Users, bg: '#FFF0E3', fg: '#9A5420' },
          ].map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.label}
                type="button"
                onClick={() => onNavigate(action.route)}
                className="synora-glow-opt flex items-center gap-3 p-3.5 rounded-xl border border-[#DDD5FA]/80 bg-[#FFFFFF]/55 hover:bg-[#FFFFFF]/90 hover:border-[#C2B3F4] text-left cursor-pointer"
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: action.bg, color: action.fg }}
                >
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#344256] truncate">{action.label}</p>
                  <p className="text-[11px] text-[#7B8798] truncate">{action.sub}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Real Research Ecosystem Snapshot */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        {[
          { label: 'Saved Papers', value: summary?.totalPapersSaved ?? 0, icon: BookOpen, tint: 'text-[#5B4A9E]' },
          { label: 'Verified Citations', value: summary?.verifiedCitationsCount ?? 0, icon: ShieldCheck, tint: 'text-[#27766A]' },
          { label: 'Experiments Logged', value: summary?.experimentsCount ?? 0, icon: FlaskConical, tint: 'text-[#3A5BA0]' },
          { label: 'Datasets Profiled', value: summary?.datasetsCount ?? 0, icon: Database, tint: 'text-[#27766A]' },
          { label: 'Methodologies', value: summary?.methodologiesCount ?? 0, icon: Compass, tint: 'text-[#9A5420]' },
        ].map((metric) => {
          const Icon = metric.icon;
          return (
            <div key={metric.label} className="synora-card synora-stat-card px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-[#627084]">{metric.label}</p>
                <p className="mt-0.5 font-display text-2xl font-bold text-[#344256] tabular-nums">
                  {loading ? '—' : metric.value}
                </p>
              </div>
              <Icon className={`w-5 h-5 shrink-0 ${metric.tint}`} />
            </div>
          );
        })}
      </section>

      {/* Main Content Split: Projects + Ongoing / Charts */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Recent Research Projects */}
        <div className="xl:col-span-7 synora-card p-6 flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#344256]">
                Recent Research Projects
              </h2>
              <p className="text-xs text-[#627084] mt-0.5">
                Pick up where you left off or start a fresh question.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-xs font-semibold text-[#648DE5] hover:text-[#4F78D3] cursor-pointer whitespace-nowrap"
            >
              View all
            </button>
          </div>

          {!hasProjects ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-10 px-4 rounded-2xl bg-[#F8FAFF] border border-dashed border-[#D6E1F3]">
              <div className="w-12 h-12 rounded-2xl bg-[#E8F0FF] text-[#648DE5] flex items-center justify-center mb-3">
                <FolderKanban className="w-6 h-6" />
              </div>
              <h3 className="font-display text-base font-semibold text-[#344256]">
                No research projects yet
              </h3>
              <p className="text-sm text-[#627084] mt-1 max-w-md">
                Start your first project in under two minutes. Ask a question like &ldquo;Does sunlight affect plant growth?&rdquo; and let your 7 AI agents work together.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('new')}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#648DE5] hover:bg-[#4F78D3] text-white px-4 py-2.5 text-sm font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Create First Project
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#EEF2F8]">
              {summary?.recentProjects.map((project) => {
                const statusInfo = getProjectStatusText(project.status);
                return (
                  <div
                    key={project.id}
                    className="py-4 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          onOpenProject(
                            project,
                            project.status === 'running' ? 'experiments' : project.hasReport ? 'results' : 'team'
                          )
                        }
                        className="text-left font-semibold text-sm text-[#344256] hover:text-[#648DE5] transition-colors truncate block max-w-full cursor-pointer"
                      >
                        {project.title}
                      </button>
                      <p className="text-xs text-[#627084] truncate mt-0.5 max-w-lg">
                        {project.question}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-[#7B8798]">
                        <span className={statusInfo.colorClass + ' font-medium'}>{statusInfo.label}</span>
                        <span aria-hidden="true">·</span>
                        <span>{project.field}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{project.progress}% complete</span>
                        <span aria-hidden="true">·</span>
                        <span>{formatRelative(project.updatedAt)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <div className="w-24 h-1.5 rounded-full bg-[#E8EDF5] overflow-hidden hidden sm:block">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${project.progress}%`,
                            backgroundColor: project.status === 'completed' ? '#48AFA0' : '#648DE5',
                          }}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenProject(
                            project,
                            project.status === 'running' ? 'experiments' : project.hasReport ? 'reports' : 'team'
                          )
                        }
                        className="text-xs font-semibold text-[#648DE5] hover:bg-[#E8F0FF] px-3 py-1.5 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        Open
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Activity + Recent Experiments */}
        <div className="xl:col-span-5 flex flex-col gap-6">
          <div className="synora-card p-6 flex flex-col">
            <h2 className="font-display text-lg font-semibold text-[#344256] mb-1">
              Recent Activity
            </h2>
            <p className="text-xs text-[#627084] mb-4">Real updates from your workspace and AI team.</p>
            {(summary?.recentActivities.length ?? 0) === 0 ? (
              <div className="flex-1 flex items-center justify-center text-xs text-[#7B8798] py-6 text-center rounded-xl bg-[#F8FAFF]">
                Activity will appear here as soon as you create or run a project.
              </div>
            ) : (
              <ul className="space-y-3">
                {summary?.recentActivities.slice(0, 5).map((act) => (
                  <li key={act.id} className="flex items-start gap-3 text-xs">
                    <Clock className="w-3.5 h-3.5 text-[#7B8798] mt-0.5 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[#344256] leading-snug">{act.message}</p>
                      <p className="text-[#7B8798] mt-0.5">{formatRelative(act.createdAt)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="synora-card p-6 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-display text-base font-semibold text-[#344256]">
                Recent Experiments
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('experiments')}
                className="text-xs font-semibold text-[#648DE5] hover:text-[#4F78D3] cursor-pointer"
              >
                Open
              </button>
            </div>
            {(summary?.recentExperiments?.length ?? 0) === 0 ? (
              <p className="text-xs text-[#7B8798] py-4 text-center rounded-xl bg-[#F8FAFF]">
                No experiments logged yet.
              </p>
            ) : (
              <ul className="space-y-2.5 text-xs">
                {summary?.recentExperiments.slice(0, 4).map((exp) => (
                  <li key={exp.id} className="rounded-xl bg-[#F8FAFF] border border-[#EEF2F8] p-3">
                    <p className="font-semibold text-[#344256] truncate">{exp.name}</p>
                    <p className="text-[11px] text-[#627084] truncate mt-0.5">
                      {exp.projectTitle} · {exp.experimentType} · {formatRelative(exp.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Statistical Overview Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 synora-card p-6">
          <h2 className="font-display text-lg font-semibold text-[#344256]">
            Projects by Research Field
          </h2>
          <p className="text-xs text-[#627084] mt-0.5 mb-5">
            See which scientific areas you explore most often.
          </p>
          {(summary?.projectsByField.length ?? 0) === 0 ? (
            <div className="h-56 flex items-center justify-center rounded-xl bg-[#F8FAFF] text-xs text-[#7B8798]">
              Create a project to populate this overview chart.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary?.projectsByField} margin={{ top: 8, right: 12, left: -16, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#EEF2F8" vertical={false} />
                  <XAxis
                    dataKey="field"
                    tick={{ fill: '#627084', fontSize: 11 }}
                    axisLine={{ stroke: '#E8EDF5' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: '#627084', fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E8EDF5',
                      borderRadius: '12px',
                      fontSize: '12px',
                      color: '#344256',
                    }}
                  />
                  <Bar dataKey="count" name="Projects" fill="#648DE5" radius={[8, 8, 0, 0]} maxBarSize={48} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 synora-card p-6">
          <h2 className="font-display text-lg font-semibold text-[#344256]">
            Research Progress Breakdown
          </h2>
          <p className="text-xs text-[#627084] mt-0.5 mb-4">
            Current status across all saved projects.
          </p>
          {(summary?.statusBreakdown.length ?? 0) === 0 ? (
            <div className="h-56 flex items-center justify-center rounded-xl bg-[#F8FAFF] text-xs text-[#7B8798]">
              Progress counts will show here once projects are created.
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="h-48 w-full sm:w-48 shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={summary?.statusBreakdown}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={3}
                    >
                      {summary?.statusBreakdown.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E8EDF5',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-2.5 flex-1 w-full">
                {summary?.statusBreakdown.map((item) => (
                  <li key={item.name} className="flex items-center justify-between text-xs">
                    <span className="flex items-center gap-2 text-[#344256]">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                      {item.name}
                    </span>
                    <span className="font-mono font-semibold text-[#344256] tabular-nums">{item.value}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
