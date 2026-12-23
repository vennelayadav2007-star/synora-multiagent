import {
  Compass,
  BookOpen,
  Database,
  Lightbulb,
  FlaskConical,
  ShieldCheck,
  FileText,
  Clock,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
} from 'lucide-react';
import type { AgentId, AgentStatus, ProjectStatus } from '../types';

export function AgentIcon({ agentId, className = 'w-5 h-5' }: { agentId: AgentId; className?: string }) {
  switch (agentId) {
    case 'lead':
      return <Compass className={className} />;
    case 'literature':
      return <BookOpen className={className} />;
    case 'data':
      return <Database className={className} />;
    case 'hypothesis':
      return <Lightbulb className={className} />;
    case 'experiment':
      return <FlaskConical className={className} />;
    case 'critic':
      return <ShieldCheck className={className} />;
    case 'report':
      return <FileText className={className} />;
  }
}

export function getAgentStatusDisplay(status: AgentStatus): {
  label: string;
  colorClass: string;
  bgClass: string;
  icon: typeof Clock;
} {
  switch (status) {
    case 'working':
      return {
        label: 'Working',
        colorClass: 'text-[#3A5BA0]',
        bgClass: 'bg-[#E8F0FF]',
        icon: Loader2,
      };
    case 'completed':
      return {
        label: 'Completed',
        colorClass: 'text-[#27766A]',
        bgClass: 'bg-[#DDF5ED]',
        icon: CheckCircle2,
      };
    case 'needs_review':
      return {
        label: 'Needs Review',
        colorClass: 'text-[#9A5420]',
        bgClass: 'bg-[#FFF0E3]',
        icon: AlertTriangle,
      };
    case 'failed':
      return {
        label: 'Failed',
        colorClass: 'text-[#B42318]',
        bgClass: 'bg-[#FEECEB]',
        icon: XCircle,
      };
    default:
      return {
        label: 'Waiting',
        colorClass: 'text-[#627084]',
        bgClass: 'bg-[#F1F5FC]',
        icon: Clock,
      };
  }
}

export function getProjectStatusText(status: ProjectStatus): { label: string; colorClass: string } {
  switch (status) {
    case 'completed':
      return { label: 'Completed', colorClass: 'text-[#27766A]' };
    case 'running':
      return { label: 'In Progress', colorClass: 'text-[#3A5BA0]' };
    case 'needs_review':
      return { label: 'Needs Review', colorClass: 'text-[#9A5420]' };
    case 'failed':
      return { label: 'Needs Attention', colorClass: 'text-[#B42318]' };
    default:
      return { label: 'Draft', colorClass: 'text-[#627084]' };
  }
}
