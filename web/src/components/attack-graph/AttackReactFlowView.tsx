import { memo, useEffect, useMemo, useState, type Dispatch, type SetStateAction } from "react";
import {
  Cable,
  CheckCircle2,
  Compass,
  Crosshair,
  Database,
  Maximize2,
  Minimize2,
  Server,
  ShieldAlert,
  Terminal,
  Zap,
} from "lucide-react";
import ReactFlow, {
  Background,
  BaseEdge,
  Controls,
  EdgeLabelRenderer,
  Handle,
  MiniMap,
  Position,
  ReactFlowProvider,
  getSmoothStepPath,
  useReactFlow,
  type EdgeProps,
  type NodeProps,
} from "reactflow";
import "reactflow/dist/style.css";
import type {
  AttackGraphObjective,
  AttackGraphPath,
  AttackGraphResponse,
} from "../../api/types";
import { cn } from "../../ui/cn";
import { SeverityBadge } from "../../ui/SeverityBadge";
import { AttackNodeDrawer } from "./AttackNodeDrawer";
import { buildTopology } from "./projection";
import type { CausalEdgeData, GraphNodeData, NodeDetailData } from "./types";

const SwimlaneGroupNode = memo(function SwimlaneGroupNode({ data }: NodeProps<GraphNodeData>) {
  return (
    <div
      className={cn(
        "h-full w-full rounded-xl border border-dashed px-3.5 py-2",
        data.state === "danger"
          ? "border-danger/35 bg-danger/5"
          : "border-accent/25 bg-accent-soft/20",
      )}
    >
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1.5 min-w-0">
          <Server className="size-3.5 text-accent shrink-0" />
          <span className="font-semibold text-ink truncate" title={data.title}>
            {data.title}
          </span>
        </div>
        {data.laneNodeCount != null && (
          <span className="shrink-0 rounded bg-surface/80 px-1.5 py-0.5 font-mono text-[10px] text-ink-3 border border-line">
            {data.laneNodeCount} 阶段
          </span>
        )}
      </div>
      {data.laneSubtitle && (
        <div
          className="mt-0.5 truncate font-mono text-[10px] text-ink-3"
          title={data.laneSubtitle}
        >
          {data.laneSubtitle}
        </div>
      )}
    </div>
  );
});

const StageCardNode = memo(function StageCardNode({ data, selected }: NodeProps<GraphNodeData>) {
  const isBroken = data.state === "danger";
  const isProven = data.state === "success";

  return (
    <div
      className={cn(
        "attack-graph-node attack-graph-node--stage",
        `attack-graph-node--${data.state || "idle"}`,
        selected && "is-selected",
      )}
      onClick={() => {
        if (data.selection) {
          data.onSelect(data.selection, data.detail);
        }
      }}
    >
      <Handle id="left" type="target" position={Position.Left} className="attack-graph-handle" />
      <div className="attack-graph-node__inner min-w-0 max-w-full">
        <div className="attack-graph-node__head">
          <span className="chain-step-pill shrink-0">{data.eyebrow}</span>
          <div className="flex items-center gap-1 shrink-0">
            {data.severity && <SeverityBadge severity={data.severity} />}
            {data.tag && (
              <span
                className={cn(
                  "attack-graph-node__tag shrink-0 font-mono text-[10px]",
                  isBroken && "bg-danger/15 text-danger border border-danger/30",
                  isProven && "bg-ok/15 text-ok border border-ok/30",
                )}
              >
                {data.tag}
              </span>
            )}
          </div>
        </div>

        {(data.hostLabel || data.networks?.length || data.routeSessionId) && (
          <div className="flex flex-wrap items-center gap-1 text-[10px] text-ink-3">
            {data.hostLabel && (
              <span className="inline-flex items-center gap-1 rounded bg-canvas px-1.5 py-0.5 font-mono text-ink-2 border border-line/70 truncate max-w-[160px]">
                <Server className="size-2.5 shrink-0 text-accent" />
                {data.hostLabel}
              </span>
            )}
            {data.routeSessionId && (
              <span className="inline-flex items-center gap-1 rounded bg-sky-500/10 px-1.5 py-0.5 font-mono text-sky-700 dark:text-sky-300 border border-sky-500/25">
                <Cable className="size-2.5 shrink-0" />
                隧道 #{data.routeSessionId}
              </span>
            )}
          </div>
        )}

        <div
          className="attack-graph-node__title text-xs font-bold text-ink leading-snug break-words"
          title={data.title}
        >
          {data.title}
        </div>

        {(data.outputCapabilityType || data.outputCapability) && (
          <div className="rounded border border-line/70 bg-canvas/80 px-2 py-1 text-[10.5px] space-y-0.5">
            {data.outputCapabilityType && (
              <div className="flex items-center gap-1 font-mono font-semibold text-accent">
                <Zap className="size-3 shrink-0" />
                <span className="truncate">{data.outputCapabilityType}</span>
              </div>
            )}
            {data.outputCapability && data.outputCapability !== data.outputCapabilityType && (
              <div className="line-clamp-2 text-ink-2 leading-snug" title={data.outputCapability}>
                {data.outputCapability}
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between pt-1 border-t border-line/40 text-[10px] text-ink-3">
          <span className="font-mono">{data.caseId ? `Case #${data.caseId}` : "漏洞转换"}</span>
          <span>
            {data.preconditionCount ? `前置 ${data.preconditionCount} 项` : "初始可触发"}
          </span>
        </div>
      </div>
      <Handle id="right" type="source" position={Position.Right} className="attack-graph-handle" />
    </div>
  );
});

const CompactGraphNode = memo(function CompactGraphNode({ data, selected }: NodeProps<GraphNodeData>) {
  const isBroken = data.state === "danger";
  const isProven = data.state === "success";

  const icon = useMemo(() => {
    if (data.kind === "objective") return <Crosshair className="size-4 text-ok" />;
    if (data.kind === "entry") return <Compass className="size-4 text-accent" />;
    if (data.kind === "verification") return <CheckCircle2 className="size-4 text-ok" />;
    if (data.kind === "vulnerability") {
      return <ShieldAlert className={cn("size-4", isBroken ? "text-danger" : "text-warn")} />;
    }
    const lower = `${data.title} ${data.meta ?? ""}`.toLowerCase();
    if (lower.includes("db") || lower.includes("database")) {
      return <Database className="size-4 text-accent" />;
    }
    if (lower.includes("ssh") || lower.includes("cmd") || lower.includes("shell") || lower.includes("execution")) {
      return <Terminal className="size-4 text-accent" />;
    }
    return <Zap className={cn("size-4", isBroken ? "text-danger" : "text-ok")} />;
  }, [data, isBroken]);

  return (
    <div
      className={cn(
        "attack-graph-node",
        `attack-graph-node--${data.kind}`,
        `attack-graph-node--${data.state || "idle"}`,
        selected && "is-selected",
      )}
      onClick={() => {
        if (data.selection) {
          data.onSelect(data.selection, data.detail);
        } else if (data.detail) {
          data.onSelect({ kind: "objective", id: 0 }, data.detail);
        }
      }}
    >
      {data.kind !== "entry" && (
        <Handle id="left" type="target" position={Position.Left} className="attack-graph-handle" />
      )}
      <div className="attack-graph-node__inner min-w-0 max-w-full">
        <div className="attack-graph-node__head">
          <span className="attack-graph-node__icon">{icon}</span>
          <span className="attack-graph-node__eyebrow truncate font-semibold" title={data.eyebrow}>
            {data.eyebrow}
          </span>
          {data.tag && (
            <span
              className={cn(
                "attack-graph-node__tag shrink-0 font-mono text-[10px]",
                isBroken && "bg-danger/15 text-danger border border-danger/30",
                isProven && "bg-ok/15 text-ok border border-ok/30",
              )}
            >
              {data.tag}
            </span>
          )}
        </div>
        <div className="attack-graph-node__body">
          <div className="attack-graph-node__title text-xs font-bold text-ink leading-snug break-words" title={data.title}>
            {data.title}
          </div>
          {data.meta && (
            <div className="attack-graph-node__meta text-[11px] text-ink-2 bg-canvas/70 border border-line/60 rounded px-2 py-1 mt-1 truncate" title={data.meta}>
              {data.meta}
            </div>
          )}
        </div>
      </div>
      {data.kind !== "objective" && (
        <Handle id="right" type="source" position={Position.Right} className="attack-graph-handle" />
      )}
    </div>
  );
});

const CausalEdge = memo(function CausalEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style,
  markerEnd,
  data,
}: EdgeProps<CausalEdgeData>) {
  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 10,
  });

  const label = data?.label;
  return (
    <>
      <BaseEdge id={id} path={edgePath} style={style} markerEnd={markerEnd} />
      {label && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: "none",
            }}
            className={cn(
              "rounded-full border px-2 py-0.5 font-mono text-[9.5px] font-medium shadow-xs",
              data?.broken
                ? "border-danger/40 bg-surface text-danger"
                : "border-line bg-surface/95 text-ink-2",
            )}
          >
            {label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});

const nodeTypes = {
  swimlaneGroup: SwimlaneGroupNode,
  stageNode: StageCardNode,
  entryNode: CompactGraphNode,
  capabilityNode: CompactGraphNode,
  objectiveNode: CompactGraphNode,
  graphNode: CompactGraphNode,
};

const edgeTypes = {
  causalEdge: CausalEdge,
};

/* ================= 因果泳道拓扑图画布 ================= */
function GraphViewInner({
  data,
  objective,
  paths,
  isFullscreen,
  setIsFullscreen,
  focusedTransitionId,
  onFocusHost,
  onFocusCase,
}: {
  data: AttackGraphResponse;
  objective: AttackGraphObjective;
  paths: AttackGraphPath[];
  isFullscreen: boolean;
  setIsFullscreen: Dispatch<SetStateAction<boolean>>;
  focusedTransitionId?: number | null;
  onFocusHost?: (hostOrAssetId: string | number) => void;
  onFocusCase?: (caseId: number) => void;
}) {
  const { fitView, setCenter } = useReactFlow();
  const [activeNodeDetail, setActiveNodeDetail] = useState<NodeDetailData | null>(null);
  const [showOrphans, setShowOrphans] = useState(false);

  const topology = useMemo(
    () =>
      buildTopology(
        data,
        objective,
        paths,
        (_sel, detail) => {
          if (detail) setActiveNodeDetail(detail);
        },
        { includeOrphans: showOrphans },
      ),
    [data, objective, paths, showOrphans],
  );

  const nodeCount = topology.nodes.length;
  const edgeCount = topology.edges.length;

  useEffect(() => {
    const timer = setTimeout(() => {
      fitView({ padding: 0.16, duration: 300 });
    }, 60);
    return () => clearTimeout(timer);
  }, [objective.id, nodeCount, edgeCount, showOrphans, fitView]);

  useEffect(() => {
    if (!focusedTransitionId) return;
    let node = topology.nodes.find((n) => n.id.endsWith(`-transition-${focusedTransitionId}`));
    if (!node && !showOrphans) {
      const isOrphan = data.transitions.some((t) => t.id === focusedTransitionId);
      if (isOrphan) {
        setShowOrphans(true);
        return;
      }
    }
    if (!node) return;
    let absX = node.position.x + 140;
    let absY = node.position.y + 80;
    if (node.parentNode) {
      const parent = topology.nodes.find((n) => n.id === node.parentNode);
      if (parent) {
        absX += parent.position.x;
        absY += parent.position.y;
      }
    }
    setCenter(absX, absY, { zoom: 1, duration: 350 });
    if (node.data.detail) {
      setActiveNodeDetail(node.data.detail);
    }
  }, [focusedTransitionId, topology.nodes, setCenter, showOrphans, data.transitions]);

  return (
    <div className="graph-canvas-container min-w-0 max-w-full">
      <div className="graph-floating-toolbar">
        <div className="flex flex-wrap items-center gap-3 px-2 border-r border-line text-[11px] text-ink-3">
          <span className="flex items-center gap-1.5">
            <i className="inline-block size-2 rounded-full bg-ok" />
            已证明突破
          </span>
          <span className="flex items-center gap-1.5">
            <i className="inline-block size-2 rounded-full bg-accent" />
            因果能力传递 (实线)
          </span>
          <span className="flex items-center gap-1.5">
            <i className="inline-block size-2 rounded-full bg-danger" />
            失效路径 (红虚线)
          </span>
        </div>

        {topology.orphanCount > 0 && (
          <button
            type="button"
            className={cn(
              "graph-tool-btn !w-auto whitespace-nowrap px-2.5 text-[11px] font-medium shrink-0",
              showOrphans && "bg-accent-soft text-accent border-accent/40",
            )}
            onClick={() => setShowOrphans((prev) => !prev)}
            title="显示/隐藏非当前主目标路径上的旁路观察阶段"
          >
            {showOrphans
              ? `隐藏旁路观察 (${topology.orphanCount})`
              : `旁路观察 (${topology.orphanCount})`}
          </button>
        )}

        <button
          type="button"
          className="graph-tool-btn"
          onClick={() => setIsFullscreen((prev) => !prev)}
          title={isFullscreen ? "退出全屏" : "全屏沉浸查看"}
          aria-label="全屏切换"
        >
          {isFullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
        </button>
      </div>

      <ReactFlow
        nodes={topology.nodes}
        edges={topology.edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        fitView
        fitViewOptions={{ padding: 0.16, maxZoom: 1 }}
        minZoom={0.2}
        maxZoom={1.6}
        nodesConnectable={false}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="var(--border)" gap={24} size={1} />
        <Controls showInteractive={false} position="bottom-left" />
        <MiniMap
          pannable
          zoomable
          position="bottom-right"
          nodeColor={(node) =>
            node.type === "swimlaneGroup"
              ? "transparent"
              : node.data.kind === "objective"
                ? "var(--ok)"
                : node.data.state === "danger"
                  ? "var(--danger)"
                  : "var(--accent)"
          }
          maskColor="var(--hover)"
        />
      </ReactFlow>

      <AttackNodeDrawer
        detail={activeNodeDetail}
        onClose={() => setActiveNodeDetail(null)}
        onFocusHost={onFocusHost}
        onFocusCase={onFocusCase}
      />
    </div>
  );
}

export function AttackReactFlowView(props: {
  data: AttackGraphResponse;
  objective: AttackGraphObjective;
  paths: AttackGraphPath[];
  isFullscreen: boolean;
  setIsFullscreen: Dispatch<SetStateAction<boolean>>;
  focusedTransitionId?: number | null;
  onFocusHost?: (hostOrAssetId: string | number) => void;
  onFocusCase?: (caseId: number) => void;
}) {
  return (
    <ReactFlowProvider>
      <GraphViewInner {...props} />
    </ReactFlowProvider>
  );
}
