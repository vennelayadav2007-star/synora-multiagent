import { useMemo } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  Handle,
  Position,
  MarkerType,
  type Node,
  type Edge,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { MessageSquareQuote, FileCheck2 } from 'lucide-react';
import { AgentIcon, getAgentStatusDisplay } from './AgentIcon';
import { AGENT_ROSTER, type AgentId, type AgentRun, type AgentStatus } from '../types';

interface WorkflowNodeData extends Record<string, unknown> {
  label: string;
  subtitle: string;
  kind: 'start' | 'agent' | 'end';
  agentId?: AgentId;
  status?: AgentStatus;
  accentBg?: string;
  accentText?: string;
  summary?: string;
  onSelect?: (agentId: AgentId) => void;
}

function SynoraWorkflowNode({ data }: NodeProps<Node<WorkflowNodeData>>) {
  if (data.kind === 'start' || data.kind === 'end') {
    const isEnd = data.kind === 'end';
    return (
      <div
        className={`rounded-2xl border px-4 py-3 min-w-[164px] text-center shadow-sm ${
          isEnd
            ? data.status === 'completed'
              ? 'bg-[#DDF5ED] border-[#9AD8C4] text-[#27766A]'
              : 'bg-white border-[#E8EDF5] text-[#344256]'
            : 'bg-[#E8F0FF] border-[#C5D8FA] text-[#3A5BA0]'
        }`}
      >
        {isEnd && <Handle type="target" position={Position.Left} className="!bg-[#648DE5] !w-2.5 !h-2.5 !border-white" />}
        <div className="flex items-center justify-center gap-2">
          {isEnd ? <FileCheck2 className="w-4 h-4 shrink-0" /> : <MessageSquareQuote className="w-4 h-4 shrink-0" />}
          <span className="text-xs font-semibold">{data.label}</span>
        </div>
        <p className="text-[10px] opacity-80 mt-0.5 truncate max-w-[150px] mx-auto">{data.subtitle}</p>
        {!isEnd && <Handle type="source" position={Position.Right} className="!bg-[#648DE5] !w-2.5 !h-2.5 !border-white" />}
      </div>
    );
  }

  const st = getAgentStatusDisplay(data.status ?? 'waiting');
  const StatusIcon = st.icon;
  const isWorking = data.status === 'working';
  const isCompleted = data.status === 'completed';

  return (
    <button
      type="button"
      onClick={() => data.agentId && data.onSelect?.(data.agentId)}
      className={`text-left rounded-2xl border px-3.5 py-3 w-[196px] bg-gradient-to-br from-[#F7F3FF] via-[#EFF4FF] to-[#EFFBF7] transition-all cursor-pointer ${
        isWorking
          ? 'border-[#648DE5] ring-4 ring-[#DCD4FF] shadow-md'
          : isCompleted
          ? 'border-[#9AD8C4] shadow-sm'
          : data.status === 'needs_review'
          ? 'border-[#F2C79B] shadow-sm'
          : data.status === 'failed'
          ? 'border-[#F1B4AF] shadow-sm'
          : 'border-[#D9D0FA] hover:border-[#B6A5F2]'
      }`}
    >
      <Handle type="target" position={Position.Left} className="!bg-[#648DE5] !w-2 !h-2 !border-white" />
      <Handle type="target" position={Position.Top} id="top" className="!bg-[#E39A5C] !w-2 !h-2 !border-white" />
      <div className="flex items-start gap-2.5">
        <div
          className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
          style={{ backgroundColor: data.accentBg, color: data.accentText }}
        >
          {data.agentId && <AgentIcon agentId={data.agentId} className="w-4 h-4" />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-[#344256] leading-tight truncate">{data.label}</p>
          <p className="text-[10px] text-[#7B8798] truncate mt-0.5">{data.subtitle}</p>
        </div>
      </div>
      <div className="mt-2.5 pt-2 border-t border-[#F1F4FA] flex items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-1 text-[10px] font-semibold ${st.colorClass}`}>
          <StatusIcon className={`w-3 h-3 ${isWorking ? 'animate-spin' : ''}`} />
          {st.label}
        </span>
        <span className="text-[10px] text-[#7B8798]">Details</span>
      </div>
      <Handle type="source" position={Position.Right} className="!bg-[#648DE5] !w-2 !h-2 !border-white" />
      <Handle type="source" position={Position.Top} id="rev-src" className="!bg-[#E39A5C] !w-2 !h-2 !border-white" />
    </button>
  );
}

const nodeTypes = {
  synoraNode: SynoraWorkflowNode,
};

interface WorkflowCanvasProps {
  agentRuns: AgentRun[];
  projectQuestion?: string;
  revisionCount?: number;
  reportReady?: boolean;
  onSelectAgent?: (agentId: AgentId) => void;
}

export function WorkflowCanvas({
  agentRuns,
  projectQuestion,
  revisionCount = 0,
  reportReady = false,
  onSelectAgent,
}: WorkflowCanvasProps) {
  const runMap = useMemo(() => {
    const m = new Map<AgentId, AgentRun>();
    for (const r of agentRuns) m.set(r.agentId, r);
    return m;
  }, [agentRuns]);

  const nodes = useMemo<Node<WorkflowNodeData>[]>(() => {
    const meta = (id: AgentId) => AGENT_ROSTER.find((a) => a.id === id)!;
    const statusOf = (id: AgentId): AgentStatus => runMap.get(id)?.status ?? 'waiting';

    return [
      {
        id: 'start',
        type: 'synoraNode',
        position: { x: 0, y: 148 },
        data: {
          kind: 'start',
          label: 'Research Question',
          subtitle: projectQuestion || 'Your question starts here',
        },
      },
      {
        id: 'lead',
        type: 'synoraNode',
        position: { x: 215, y: 136 },
        data: {
          kind: 'agent',
          agentId: 'lead',
          label: 'Research Lead',
          subtitle: meta('lead').role,
          accentBg: meta('lead').accentBg,
          accentText: meta('lead').accentText,
          status: statusOf('lead'),
          onSelect: onSelectAgent,
        },
      },
      {
        id: 'literature',
        type: 'synoraNode',
        position: { x: 465, y: 60 },
        data: {
          kind: 'agent',
          agentId: 'literature',
          label: 'Literature Agent',
          subtitle: meta('literature').role,
          accentBg: meta('literature').accentBg,
          accentText: meta('literature').accentText,
          status: statusOf('literature'),
          onSelect: onSelectAgent,
        },
      },
      {
        id: 'data',
        type: 'synoraNode',
        position: { x: 465, y: 214 },
        data: {
          kind: 'agent',
          agentId: 'data',
          label: 'Data Agent',
          subtitle: meta('data').role,
          accentBg: meta('data').accentBg,
          accentText: meta('data').accentText,
          status: statusOf('data'),
          onSelect: onSelectAgent,
        },
      },
      {
        id: 'hypothesis',
        type: 'synoraNode',
        position: { x: 715, y: 136 },
        data: {
          kind: 'agent',
          agentId: 'hypothesis',
          label: 'Hypothesis Agent',
          subtitle: meta('hypothesis').role,
          accentBg: meta('hypothesis').accentBg,
          accentText: meta('hypothesis').accentText,
          status: statusOf('hypothesis'),
          onSelect: onSelectAgent,
        },
      },
      {
        id: 'experiment',
        type: 'synoraNode',
        position: { x: 965, y: 136 },
        data: {
          kind: 'agent',
          agentId: 'experiment',
          label: 'Experiment Agent',
          subtitle: meta('experiment').role,
          accentBg: meta('experiment').accentBg,
          accentText: meta('experiment').accentText,
          status: statusOf('experiment'),
          onSelect: onSelectAgent,
        },
      },
      {
        id: 'critic',
        type: 'synoraNode',
        position: { x: 1215, y: 136 },
        data: {
          kind: 'agent',
          agentId: 'critic',
          label: 'Critic Agent',
          subtitle: meta('critic').role,
          accentBg: meta('critic').accentBg,
          accentText: meta('critic').accentText,
          status: statusOf('critic'),
          onSelect: onSelectAgent,
        },
      },
      {
        id: 'report',
        type: 'synoraNode',
        position: { x: 1465, y: 136 },
        data: {
          kind: 'agent',
          agentId: 'report',
          label: 'Report Agent',
          subtitle: meta('report').role,
          accentBg: meta('report').accentBg,
          accentText: meta('report').accentText,
          status: statusOf('report'),
          onSelect: onSelectAgent,
        },
      },
      {
        id: 'end',
        type: 'synoraNode',
        position: { x: 1715, y: 148 },
        data: {
          kind: 'end',
          label: 'Final Report',
          subtitle: reportReady ? 'Ready to download' : '14 academic sections',
          status: reportReady ? 'completed' : 'waiting',
        },
      },
    ];
  }, [runMap, projectQuestion, reportReady, onSelectAgent]);

  const edges = useMemo<Edge[]>(() => {
    const isActive = (id: AgentId) => runMap.get(id)?.status === 'working';
    const isDone = (id: AgentId) => runMap.get(id)?.status === 'completed';

    const styleFor = (done: boolean, active: boolean) => ({
      stroke: done ? '#48AFA0' : active ? '#648DE5' : '#BACAE6',
      strokeWidth: done || active ? 2.4 : 1.8,
    });

    const arrow = (done: boolean, active: boolean) => ({
      type: MarkerType.ArrowClosed,
      color: done ? '#48AFA0' : active ? '#648DE5' : '#BACAE6',
      width: 14,
      height: 14,
    });

    return [
      {
        id: 'e-start-lead',
        source: 'start',
        target: 'lead',
        type: 'smoothstep',
        animated: isActive('lead'),
        style: styleFor(isDone('lead'), isActive('lead')),
        markerEnd: arrow(isDone('lead'), isActive('lead')),
      },
      {
        id: 'e-lead-lit',
        source: 'lead',
        target: 'literature',
        type: 'smoothstep',
        animated: isActive('literature'),
        style: styleFor(isDone('literature'), isActive('literature')),
        markerEnd: arrow(isDone('literature'), isActive('literature')),
      },
      {
        id: 'e-lead-data',
        source: 'lead',
        target: 'data',
        type: 'smoothstep',
        animated: isActive('data'),
        style: styleFor(isDone('data'), isActive('data')),
        markerEnd: arrow(isDone('data'), isActive('data')),
      },
      {
        id: 'e-lit-hyp',
        source: 'literature',
        target: 'hypothesis',
        type: 'smoothstep',
        animated: isActive('hypothesis'),
        style: styleFor(isDone('hypothesis'), isActive('hypothesis')),
        markerEnd: arrow(isDone('hypothesis'), isActive('hypothesis')),
      },
      {
        id: 'e-data-hyp',
        source: 'data',
        target: 'hypothesis',
        type: 'smoothstep',
        animated: isActive('hypothesis'),
        style: styleFor(isDone('hypothesis'), isActive('hypothesis')),
        markerEnd: arrow(isDone('hypothesis'), isActive('hypothesis')),
      },
      {
        id: 'e-hyp-exp',
        source: 'hypothesis',
        target: 'experiment',
        type: 'smoothstep',
        animated: isActive('experiment'),
        style: styleFor(isDone('experiment'), isActive('experiment')),
        markerEnd: arrow(isDone('experiment'), isActive('experiment')),
      },
      {
        id: 'e-exp-critic',
        source: 'experiment',
        target: 'critic',
        type: 'smoothstep',
        animated: isActive('critic'),
        style: styleFor(isDone('critic'), isActive('critic')),
        markerEnd: arrow(isDone('critic'), isActive('critic')),
      },
      {
        id: 'e-critic-exp-rev',
        source: 'critic',
        sourceHandle: 'rev-src',
        target: 'experiment',
        targetHandle: 'top',
        type: 'smoothstep',
        label: revisionCount > 0 ? `Revision pass (${revisionCount})` : 'Revision loop',
        labelStyle: { fill: revisionCount > 0 ? '#9A5420' : '#7B8798', fontSize: 10, fontWeight: 600 },
        labelBgStyle: { fill: revisionCount > 0 ? '#FFF0E3' : '#FFFFFF', stroke: '#E8EDF5' },
        labelBgPadding: [6, 4],
        labelBgBorderRadius: 8,
        animated: revisionCount > 0 || runMap.get('critic')?.status === 'needs_review',
        style: {
          stroke: revisionCount > 0 ? '#E39A5C' : '#CBD5E8',
          strokeWidth: revisionCount > 0 ? 2.2 : 1.5,
          strokeDasharray: '5 5',
        },
        markerEnd: {
          type: MarkerType.ArrowClosed,
          color: revisionCount > 0 ? '#E39A5C' : '#CBD5E8',
          width: 13,
          height: 13,
        },
      },
      {
        id: 'e-critic-report',
        source: 'critic',
        target: 'report',
        type: 'smoothstep',
        animated: isActive('report'),
        style: styleFor(isDone('report'), isActive('report')),
        markerEnd: arrow(isDone('report'), isActive('report')),
      },
      {
        id: 'e-report-end',
        source: 'report',
        target: 'end',
        type: 'smoothstep',
        animated: isActive('report'),
        style: styleFor(reportReady, isActive('report')),
        markerEnd: arrow(reportReady, isActive('report')),
      },
    ];
  }, [runMap, revisionCount, reportReady]);

  return (
    <div
      className="h-[370px] w-full rounded-2xl border border-[#DCE5F5] overflow-hidden"
      style={{
        background:
          'radial-gradient(ellipse 60% 60% at 10% 15%, rgba(232, 240, 255, 0.85) 0%, transparent 65%), radial-gradient(ellipse 55% 55% at 90% 20%, rgba(238, 233, 255, 0.78) 0%, transparent 65%), radial-gradient(ellipse 50% 50% at 75% 90%, rgba(221, 245, 237, 0.65) 0%, transparent 65%), #F6F9FF',
      }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.16 }}
        minZoom={0.35}
        maxZoom={1.5}
        nodesDraggable={false}
        nodesConnectable={false}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#BFCFE9" gap={22} size={1.2} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
