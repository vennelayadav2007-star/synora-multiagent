import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Home,
  PlusCircle,
  FolderKanban,
  Users,
  BookOpen,
  BarChart3,
  FlaskConical,
  ClipboardCheck,
  FileText,
  Settings as SettingsIcon,
  PanelLeftClose,
  PanelLeftOpen,
  Bell,
  Menu,
  X,
  ChevronDown,
  AlertCircle,
  Compass,
  ShieldCheck,
} from 'lucide-react';
import { SynoraLogo } from './components/SynoraLogo';
import { SynoraCursor } from './components/SynoraCursor';
import { LoadingScreen } from './components/LoadingScreen';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { WelcomePage } from './pages/WelcomePage';
import { api } from './lib/api';
import { HomeDashboard, type NavRoute } from './pages/HomeDashboard';
import { NewResearchPage } from './pages/NewResearchPage';
import { MyResearchPage } from './pages/MyResearchPage';
import { AITeamPage } from './pages/AITeamPage';
import { ResearchPapersPage } from './pages/ResearchPapersPage';
import { MethodologyPage } from './pages/MethodologyPage';
import { DataAnalysisPage } from './pages/DataAnalysisPage';
import { ExperimentsPage } from './pages/ExperimentsPage';
import { CitationsPage } from './pages/CitationsPage';
import { ResearchResultsPage } from './pages/ResearchResultsPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import type {
  ActivityEvent,
  AgentId,
  AgentStatus,
  DashboardSummary,
  ProjectDetailResponse,
  ResearchProject,
  ResearchReport,
  ScientificPaper,
  StatsAnalysisResult,
  UserSettings,
} from './types';

const AVATAR_IMG = '/src/assets/images/synora_researcher_avatar_1797844896271.jpg';

const NAV_ITEMS: { id: NavRoute; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'new', label: 'New Research', icon: PlusCircle },
  { id: 'projects', label: 'My Research', icon: FolderKanban },
  { id: 'team', label: 'AI Research Team', icon: Users },
  { id: 'papers', label: 'Literature Review', icon: BookOpen },
  { id: 'methodology', label: 'Methodology', icon: Compass },
  { id: 'data', label: 'Data Analysis', icon: BarChart3 },
  { id: 'experiments', label: 'Experiments', icon: FlaskConical },
  { id: 'citations', label: 'Citations', icon: ShieldCheck },
  { id: 'results', label: 'Research Results', icon: ClipboardCheck },
  { id: 'reports', label: 'Reports & IEEE', icon: FileText },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

const DEFAULT_USER_SETTINGS: UserSettings = {
  researcherName: 'Shanmuga Priya',
  researcherRole: 'Student Researcher',
  institution: 'University Research Lab',
  defaultField: 'Biology & Life Sciences',
  preferredLanguageLevel: 'simple',
  autoCriticRevision: true,
  includeSampleOption: true,
  sidebarCollapsed: false,
};

export default function App() {
  const [bootLoading, setBootLoading] = useState(true);
  const [showWelcome, setShowWelcome] = useState(true);
  const [route, setRoute] = useState<NavRoute>('home');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [allPapers, setAllPapers] = useState<(ScientificPaper & { projectTitle: string })[]>([]);
  const [allReports, setAllReports] = useState<(ResearchReport & { projectTitle: string; projectField: string })[]>([]);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_USER_SETTINGS);
  const [dataLoading, setDataLoading] = useState(true);

  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [projectDetail, setProjectDetail] = useState<ProjectDetailResponse | null>(null);
  const [startingRun, setStartingRun] = useState(false);
  const [toastError, setToastError] = useState<string | null>(null);

  const showError = (msg: string) => {
    setToastError(msg);
    setTimeout(() => setToastError((cur) => (cur === msg ? null : cur)), 5500);
  };

  const refreshWorkspace = useCallback(async () => {
    try {
      const [dash, projList, papersList, reportsList, userSet] = await Promise.all([
        api.getDashboard(),
        api.listProjects(),
        api.listAllPapers(),
        api.listReports(),
        api.getSettings(),
      ]);
      setSummary(dash);
      setProjects(projList);
      setAllPapers(papersList);
      setAllReports(reportsList);
      setSettings(userSet);
      setSidebarCollapsed(Boolean(userSet.sidebarCollapsed));
      setSelectedProjectId((cur) => cur ?? (projList[0]?.id ?? null));
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to load workspace data.');
    } finally {
      setDataLoading(false);
    }
  }, []);

  const refreshProjectDetail = useCallback(async (id: string) => {
    try {
      const detail = await api.getProjectDetail(id);
      setProjectDetail(detail);
    } catch {
      setProjectDetail(null);
    }
  }, []);

  useEffect(() => {
    void refreshWorkspace();
    const timer = setTimeout(() => setBootLoading(false), 700);
    return () => clearTimeout(timer);
  }, [refreshWorkspace]);

  useEffect(() => {
    if (selectedProjectId) {
      void refreshProjectDetail(selectedProjectId);
    } else {
      setProjectDetail(null);
    }
  }, [selectedProjectId, refreshProjectDetail]);

  // Close notifications on outside click
  useEffect(() => {
    if (!notifOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [notifOpen]);

  // Real SSE Live Streaming Subscription for Selected Project
  useEffect(() => {
    if (!selectedProjectId) return;
    const es = new EventSource(`/api/projects/${selectedProjectId}/stream`);

    es.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data) as {
          type: 'state' | 'agent' | 'activity' | 'done' | 'error';
          progress?: number;
          currentStage?: string;
          activeAgent?: AgentId | null;
          agentId?: AgentId;
          agentStatus?: AgentStatus;
          summary?: string;
          activity?: ActivityEvent;
          status?: string;
          revisionCount?: number;
          error?: string;
        };

        setProjectDetail((prev) => {
          if (!prev || prev.project.id !== selectedProjectId) return prev;
          const nextProject = { ...prev.project };
          if (typeof msg.progress === 'number') nextProject.progress = msg.progress;
          if (msg.currentStage) nextProject.currentStage = msg.currentStage;
          if (msg.activeAgent !== undefined) nextProject.activeAgent = msg.activeAgent;
          if (msg.status) nextProject.status = msg.status as ResearchProject['status'];
          if (typeof msg.revisionCount === 'number') nextProject.revisionCount = msg.revisionCount;

          let nextRuns = prev.agentRuns;
          if (msg.type === 'agent' && msg.agentId && msg.agentStatus) {
            nextRuns = prev.agentRuns.map((r) =>
              r.agentId === msg.agentId
                ? { ...r, status: msg.agentStatus!, summary: msg.summary ?? r.summary }
                : r
            );
          }

          let nextActivities = prev.activities;
          if (msg.type === 'activity' && msg.activity) {
            const exists = prev.activities.some((a) => a.id === msg.activity!.id);
            if (!exists) {
              nextActivities = [msg.activity, ...prev.activities].slice(0, 100);
            }
          }

          return {
            ...prev,
            project: nextProject,
            agentRuns: nextRuns,
            activities: nextActivities,
          };
        });

        if (msg.type === 'error' && msg.error) {
          showError(msg.error);
        }

        if (msg.type === 'done' || msg.type === 'error' || (msg.type === 'agent' && msg.agentStatus === 'completed')) {
          void refreshProjectDetail(selectedProjectId);
          void refreshWorkspace();
        }
      } catch {
        // Ignore malformed SSE ping
      }
    };

    return () => {
      es.close();
    };
  }, [selectedProjectId, refreshProjectDetail, refreshWorkspace]);

  const handleNavigate = (next: NavRoute) => {
    setRoute(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenProject = (project: ResearchProject, targetRoute: NavRoute = 'team') => {
    setSelectedProjectId(project.id);
    handleNavigate(targetRoute);
  };

  const handleProjectStarted = async (project: ResearchProject) => {
    setSelectedProjectId(project.id);
    await refreshWorkspace();
    await refreshProjectDetail(project.id);
    handleNavigate('experiments');
  };

  const handleStartRun = async () => {
    if (!selectedProjectId) return;
    setStartingRun(true);
    try {
      await api.startResearch(selectedProjectId);
      await refreshProjectDetail(selectedProjectId);
      await refreshWorkspace();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to start research workflow.');
    } finally {
      setStartingRun(false);
    }
  };

  const handleDeleteProject = async (id: string) => {
    try {
      await api.deleteProject(id);
      if (selectedProjectId === id) {
        setSelectedProjectId(null);
        setProjectDetail(null);
      }
      await refreshWorkspace();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to delete project.');
    }
  };

  const handleStatsUpdated = (stats: StatsAnalysisResult) => {
    setProjectDetail((prev) => (prev ? { ...prev, stats } : prev));
  };

  const handleReportSaved = (report: ResearchReport) => {
    setProjectDetail((prev) => (prev ? { ...prev, report } : prev));
    void refreshWorkspace();
  };

  const handleSaveSettings = async (patch: Partial<UserSettings>) => {
    const updated = await api.saveSettings(patch);
    setSettings(updated);
    setSidebarCollapsed(updated.sidebarCollapsed);
  };

  const toggleSidebar = async () => {
    const next = !sidebarCollapsed;
    setSidebarCollapsed(next);
    try {
      await api.saveSettings({ sidebarCollapsed: next });
    } catch {
      // Keep UI responsive
    }
  };

  const activeNav = NAV_ITEMS.find((i) => i.id === route) ?? NAV_ITEMS[0];

  const renderSidebarContent = (isMobile = false) => {
    const compact = !isMobile && sidebarCollapsed;
    return (
      <div className="flex flex-col h-full">
        {/* Brand Header */}
        <div
          className={`flex items-center border-b border-[#EEF2F8] h-[72px] shrink-0 ${
            compact ? 'justify-center px-2' : 'justify-between px-5'
          }`}
        >
          <button
            type="button"
            onClick={() => handleNavigate('home')}
            className="flex items-center gap-2.5 text-left cursor-pointer min-w-0"
          >
            <SynoraLogo size={36} className="shrink-0" />
            {!compact && (
              <div className="min-w-0">
                <p className="synora-brand-text text-xl leading-none pr-1">
                  SYNORA
                </p>
                <p className="text-[10px] italic text-[#7B8798] truncate mt-1">
                  Research Smarter. Discover Better.
                </p>
              </div>
            )}
          </button>
          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="p-2 rounded-lg text-[#627084] hover:bg-[#F3F6FD] cursor-pointer"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                title={compact ? item.label : undefined}
                className={`synora-glow-opt w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium cursor-pointer ${
                  compact ? 'justify-center' : ''
                } ${
                  active
                    ? 'bg-gradient-to-r from-[#DCD4FF]/90 to-[#DCEAFF]/90 text-[#3E4C9A] font-semibold shadow-[0_4px_12px_-6px_rgba(124,95,212,0.28)] border border-[#CBBDFB]/70'
                    : 'text-[#596880] hover:bg-[#FFFFFF]/70 hover:text-[#344256] border border-transparent'
                }`}
              >
                <Icon className={`w-[18px] h-[18px] shrink-0 ${active ? 'text-[#648DE5]' : 'text-[#7B8798]'}`} />
                {!compact && <span className="truncate whitespace-nowrap">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Collapse Button (Desktop) */}
        {!isMobile && (
          <div className="p-3 border-t border-[#EEF2F8]">
            <button
              type="button"
              onClick={() => void toggleSidebar()}
              className={`w-full flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#627084] hover:bg-[#F3F6FD] hover:text-[#344256] transition-colors cursor-pointer ${
                compact ? 'justify-center' : ''
              }`}
              aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {compact ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
              {!compact && <span>Collapse menu</span>}
            </button>
          </div>
        )}
      </div>
    );
  };

  if (showWelcome) {
    return (
      <>
        <SynoraCursor />
        <LoadingScreen visible={bootLoading} />
        <WelcomePage
          onEnter={() => {
            setRoute('home');
            setShowWelcome(false);
          }}
          onStartNew={() => {
            setRoute('new');
            setShowWelcome(false);
          }}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen text-[#344256] flex relative overflow-x-clip">
      <SynoraCursor />
      {/* Bespoke flowing pastel scientific ribbon artwork + animated constellation nodes */}
      <AmbientBackdrop />

      <LoadingScreen visible={bootLoading} />

      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 backdrop-blur-xl border-r border-[#DCD3FB]/80 shadow-[4px_0_24px_-12px_rgba(124,95,212,0.16)] sticky top-0 h-screen z-20 transition-[width] duration-200 ease-out ${
          sidebarCollapsed ? 'w-[76px]' : 'w-[258px]'
        }`}
        style={{
          background:
            'linear-gradient(180deg, rgba(238, 232, 255, 0.90) 0%, rgba(230, 240, 255, 0.88) 55%, rgba(225, 246, 239, 0.87) 100%)',
        }}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-[#344256]/30 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-[270px] backdrop-blur-xl h-full shadow-2xl border-r border-[#DCD3FB]"
              style={{
                background:
                  'linear-gradient(180deg, rgba(238, 232, 255, 0.96) 0%, rgba(230, 240, 255, 0.96) 55%, rgba(225, 246, 239, 0.96) 100%)',
              }}
            >
              {renderSidebarContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Right Column: Top Bar + Main Content */}
      <div className="flex-1 flex flex-col min-w-0 relative z-10">
        {/* Top Navigation Bar */}
        <header
          className="sticky top-0 z-30 h-[72px] backdrop-blur-xl border-b border-[#DCD3FB]/75 shadow-[0_2px_18px_-10px_rgba(124,95,212,0.16)] px-4 sm:px-7 flex items-center justify-between gap-4"
          style={{
            background:
              'linear-gradient(90deg, rgba(239, 233, 255, 0.88) 0%, rgba(231, 241, 255, 0.86) 58%, rgba(255, 239, 226, 0.84) 100%)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-xl text-[#344256] hover:bg-[#F3F6FD] cursor-pointer shrink-0"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="font-display text-base font-semibold text-[#344256] truncate">
                {activeNav.label}
              </p>
              {projects.length > 0 && route !== 'home' && route !== 'new' && route !== 'settings' && (
                <div className="relative inline-flex items-center max-w-[260px]">
                  <select
                    value={selectedProjectId ?? ''}
                    onChange={(e) => setSelectedProjectId(e.target.value || null)}
                    aria-label="Select active research project"
                    className="appearance-none bg-transparent pr-5 text-xs text-[#648DE5] font-medium truncate focus:outline-none cursor-pointer"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="w-3.5 h-3.5 text-[#648DE5] pointer-events-none -ml-4" />
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Notifications Popover */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative p-2.5 rounded-xl text-[#627084] hover:bg-[#F3F6FD] hover:text-[#344256] transition-colors cursor-pointer"
                aria-label="Research activity notifications"
              >
                <Bell className="w-[18px] h-[18px]" />
              </button>
              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.98 }}
                    transition={{ duration: 0.15 }}
                    className="absolute right-0 mt-2 w-80 rounded-2xl bg-[#F5F1FF]/95 backdrop-blur-xl border border-[#DCD3FB] shadow-xl p-4 z-50"
                  >
                    <p className="text-xs font-semibold text-[#344256] mb-3">Recent Updates</p>
                    {(summary?.recentActivities.length ?? 0) === 0 ? (
                      <p className="text-xs text-[#7B8798] py-4 text-center">No updates yet.</p>
                    ) : (
                      <ul className="space-y-2.5 max-h-64 overflow-y-auto">
                        {summary?.recentActivities.slice(0, 6).map((a) => (
                          <li key={a.id} className="text-xs border-b border-[#F3F6FC] pb-2 last:border-b-0">
                            <p className="text-[#344256] leading-snug">{a.message}</p>
                            <p className="text-[10px] text-[#7B8798] mt-0.5">
                              {new Date(a.createdAt).toLocaleTimeString()}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* User Profile Button */}
            <button
              type="button"
              onClick={() => handleNavigate('settings')}
              className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-xl hover:bg-[#F3F6FD] transition-colors cursor-pointer"
            >
              <div className="w-9 h-9 rounded-full overflow-hidden bg-[#E8F0FF] border border-[#D2E0FC] shrink-0">
                <img
                  src={AVATAR_IMG}
                  alt={settings.researcherName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
              </div>
              <div className="hidden sm:block text-left min-w-0">
                <p className="text-xs font-semibold text-[#344256] truncate max-w-[140px]">
                  {settings.researcherName}
                </p>
                <p className="text-[10px] text-[#7B8798] truncate max-w-[140px]">
                  {settings.researcherRole}
                </p>
              </div>
            </button>
          </div>
        </header>

        {/* Global Error Toast */}
        <AnimatePresence>
          {toastError && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="mx-4 sm:mx-8 mt-4 rounded-xl bg-[#FEECEB] border border-[#F5C2BE] px-4 py-3 text-xs text-[#B42318] flex items-center justify-between gap-3"
            >
              <span className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                {toastError}
              </span>
              <button type="button" onClick={() => setToastError(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Workspace Canvas */}
        <main
          className={`flex-1 p-4 sm:p-6 lg:p-8 w-full mx-auto ${
            route === 'home' ? 'max-w-none' : 'max-w-[1440px]'
          }`}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={route}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            >
              {route === 'home' && (
                <HomeDashboard
                  summary={summary}
                  loading={dataLoading}
                  onNavigate={handleNavigate}
                  onOpenProject={handleOpenProject}
                />
              )}
              {route === 'new' && (
                <NewResearchPage
                  defaultField={settings.defaultField}
                  onProjectStarted={(p) => void handleProjectStarted(p)}
                />
              )}
              {route === 'projects' && (
                <MyResearchPage
                  projects={projects}
                  onNavigate={handleNavigate}
                  onOpenProject={handleOpenProject}
                  onDeleteProject={(id) => void handleDeleteProject(id)}
                />
              )}
              {route === 'team' && (
                <AITeamPage
                  detail={projectDetail}
                  onStartRun={() => void handleStartRun()}
                  onRefreshDetail={(id) => {
                    void refreshProjectDetail(id);
                    void refreshWorkspace();
                  }}
                  onNavigate={handleNavigate}
                  startingRun={startingRun}
                />
              )}
              {route === 'papers' && (
                <ResearchPapersPage
                  detail={projectDetail}
                  allPapers={allPapers}
                  onRefreshDetail={(id) => {
                    void refreshProjectDetail(id);
                    void refreshWorkspace();
                  }}
                />
              )}
              {route === 'methodology' && (
                <MethodologyPage
                  detail={projectDetail}
                  onRefreshDetail={(id) => {
                    void refreshProjectDetail(id);
                    void refreshWorkspace();
                  }}
                />
              )}
              {route === 'data' && (
                <DataAnalysisPage
                  detail={projectDetail}
                  onDataUploaded={() => {
                    if (selectedProjectId) void refreshProjectDetail(selectedProjectId);
                    void refreshWorkspace();
                  }}
                  onNavigate={handleNavigate}
                />
              )}
              {route === 'experiments' && (
                <ExperimentsPage
                  detail={projectDetail}
                  onStartRun={() => void handleStartRun()}
                  onStatsUpdated={handleStatsUpdated}
                  onRefreshDetail={(id) => {
                    void refreshProjectDetail(id);
                    void refreshWorkspace();
                  }}
                  onNavigate={handleNavigate}
                  startingRun={startingRun}
                />
              )}
              {route === 'citations' && (
                <CitationsPage
                  detail={projectDetail}
                  onRefreshDetail={(id) => {
                    void refreshProjectDetail(id);
                    void refreshWorkspace();
                  }}
                />
              )}
              {route === 'results' && (
                <ResearchResultsPage detail={projectDetail} onNavigate={handleNavigate} />
              )}
              {route === 'reports' && (
                <ReportsPage
                  detail={projectDetail}
                  allReports={allReports}
                  settings={settings}
                  onReportSaved={handleReportSaved}
                  onRefreshDetail={(id) => {
                    void refreshProjectDetail(id);
                    void refreshWorkspace();
                  }}
                  onSelectProjectById={(pid) => setSelectedProjectId(pid)}
                  onNavigate={handleNavigate}
                />
              )}
              {route === 'settings' && (
                <SettingsPage
                  settings={settings}
                  geminiConfigured={Boolean(summary?.geminiConfigured)}
                  onSave={handleSaveSettings}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
