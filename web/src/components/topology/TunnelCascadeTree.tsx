import { memo, useEffect, useMemo } from "react";
import {
  Cable,
  Network,
  RadioTower,
  Server,
  ShieldCheck,
} from "lucide-react";
import ReactFlow, {
  Background,
  BaseEdge,
  Controls,
  EdgeLabelRenderer,
  Handle,
  MarkerType,
  Position,
  ReactFlowProvider,
  getSmoothStepPath,
  useReactFlow,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from "reactflow";
import "reactflow/dist/style.css";
import type { AssetGraphNode, GraphNodeId, GraphTunnel } from "../../api/types";
import { cn } from "../../ui/cn";

export const ROUTE_LABELS: Record<string, string> = {
  CAPABILITY_REVERSE_SOCKS5: "反向 SOCKS5",
  REVERSE_SOCKS5: "反向 SOCKS5",
  REVERSE_SOCKS5_MULTIPLEX: "反向 SOCKS5（多路复用）",
  FORWARD_SOCKS5: "正向 SOCKS5",
  SSH_DYNAMIC: "SSH 动态转发",
  SSH_DYNAMIC_SOCKS5: "SSH 动态转发",
  SOCKS5_TUNNEL: "SOCKS5 隧道",
  HTTP_CONNECT_TUNNEL: "HTTP CONNECT",
  TCP_FORWARD: "TCP 端口转发",
};

export const isTunnelActive = (route: GraphTunnel) =>
  route.status === "ACTIVE" || route.status === "OPEN" || route.status === "READY";

export function tunnelStatusLabel(route: GraphTunnel) {
  switch (route.status) {
    case "ACTIVE":
    case "OPEN":
      return "活动会话";
    case "CLOSED":
      return "已关闭";
    case "EXPIRED":
      return "已失效";
    case "STALE":
      return "已断开";
    case "FAILED":
      return "建立失败";
    case "STARTING":
      return "建立中";
    default:
      return route.status || "状态未知";
  }
}

export function tunnelRouteLabel(route: GraphTunnel) {
  return ROUTE_LABELS[route.route_type] || route.endpoint_protocol || route.route_type;
}

export function tunnelRouteName(route: GraphTunnel) {
  return (
    route.jump_host ||
    route.source_address ||
    (route.capability_id ? `能力 #${route.capability_id}` : "来源未归属")
  );
}

export function tunnelTransportDirection(route: GraphTunnel) {
  switch (route.provider) {
    case "CAPABILITY_PIVOT":
      return "callback" as const;
    case "OPENSSH_DYNAMIC":
    case "HTTP_TUNNEL_PIVOT":
      return "forward" as const;
    default:
      return "unknown" as const;
  }
}

export function tunnelVerificationMeta(state?: string | null) {
  switch (state) {
    case "VERIFIED":
      return { label: "已验证可用", tone: "ok" as const };
    case "DEGRADED":
      return { label: "部分受限", tone: "warn" as const };
    case "FAILED":
      return { label: "探测失败", tone: "danger" as const };
    case "UNVERIFIED":
      return { label: "待探测", tone: "idle" as const };
    default:
      return { label: state || "未验证", tone: "idle" as const };
  }
}

export function buildRouteGroups(tunnels: GraphTunnel[]) {
  const groups = new Map<string, GraphTunnel[]>();
  for (const route of tunnels) {
    const source =
      route.source_node_id ??
      route.source_host_id ??
      route.jump_asset_id ??
      route.capability_id ??
      route.jump_host ??
      route.id;
    const chain = (route.relay_chain || []).map((hop) => [
      hop.node_id ?? hop.capability_id,
      hop.host,
    ]);
    const key = JSON.stringify([source, route.provider, route.endpoint_protocol, chain]);
    const group = groups.get(key);
    if (group) group.push(route);
    else groups.set(key, [route]);
  }
  return Array.from(groups, ([key, sessions]) => {
    sessions.sort((a, b) => Number(isTunnelActive(b)) - Number(isTunnelActive(a)) || b.id - a.id);
    const firstSessionId = Math.min(...sessions.map((s) => s.id));
    return {
      key,
      sessions,
      firstSessionId,
      route:
        sessions.find(isTunnelActive) ??
        sessions.find((session) => session.target_node_ids?.length) ??
        sessions[0],
      targets: Array.from(new Set(sessions.flatMap((session) => session.target_node_ids ?? []))),
    };
  }).sort(
    (a, b) =>
      Number(isTunnelActive(b.route)) - Number(isTunnelActive(a.route)) ||
      a.firstSessionId - b.firstSessionId,
  );
}

export type RouteGroup = ReturnType<typeof buildRouteGroups>[number];

export interface TunnelPenetrationEdgeMeta {
  kind: "direct" | "bootstrap" | "transport_relay";
  label: string;
  active: boolean;
  direction: "callback" | "forward" | "unknown";
  viaSessionId?: number;
}

/** 根据 parent_route_id 与 bootstrap_via 推导每个跳板组的上游部署父节点与跨段穿透统计。 */
export function resolveTunnelDeployParents(groups: RouteGroup[]) {
  const groupBySessionId = new Map<number, RouteGroup>();
  groups.forEach((group) => {
    group.sessions.forEach((s) => {
      groupBySessionId.set(s.id, group);
    });
  });

  const parentByGroupKey = new Map<
    string,
    { parentGroupKey: string; viaSessionId: number; count: number }
  >();

  groups.forEach((group) => {
    if (group.route.relay_chain?.length) return;
    const counts = new Map<string, { count: number; minViaSession: number; isExplicitParent: boolean }>();

    const recordCandidate = (rawId: number | null | undefined, explicit: boolean) => {
      if (rawId == null) return;
      const upstream = groupBySessionId.get(rawId);
      if (!upstream || upstream.key === group.key) return;
      // 按组内首次会话序号保障严格有向无环，避免双向历史复用造成环路
      if (upstream.firstSessionId >= group.firstSessionId) return;
      const cur = counts.get(upstream.key) ?? {
        count: 0,
        minViaSession: rawId,
        isExplicitParent: false,
      };
      cur.count += 1;
      cur.minViaSession = Math.min(cur.minViaSession, rawId);
      if (explicit) cur.isExplicitParent = true;
      counts.set(upstream.key, cur);
    };

    group.sessions.forEach((session) => {
      recordCandidate(session.parent_route_id, true);
      (session.bootstrap_via ?? []).forEach((item) => {
        recordCandidate(item.route_session_id, false);
      });
    });

    if (counts.size > 0) {
      const ranked = Array.from(counts.entries()).sort((a, b) => {
        if (a[1].isExplicitParent !== b[1].isExplicitParent) {
          return a[1].isExplicitParent ? -1 : 1;
        }
        if (b[1].count !== a[1].count) return b[1].count - a[1].count;
        return a[1].minViaSession - b[1].minViaSession;
      });
      const [parentGroupKey, meta] = ranked[0];
      parentByGroupKey.set(group.key, {
        parentGroupKey,
        viaSessionId: meta.minViaSession,
        count: meta.count,
      });
    }
  });

  return parentByGroupKey;
}

interface ControlRootNodeData {
  kind: "root";
  activeCount: number;
  totalSessions: number;
  hopCount: number;
}

interface RelayHopNodeData {
  kind: "relay";
  label: string;
  sublabel?: string;
  hopOrder: number;
  active: boolean;
}

interface EgressHopNodeData {
  kind: "egress";
  group: RouteGroup;
  hopDepth: number;
  isSelected: boolean;
  nodesById: Map<GraphNodeId, AssetGraphNode>;
  onSelect: (group: RouteGroup) => void;
}

type TunnelFlowNodeData = ControlRootNodeData | RelayHopNodeData | EgressHopNodeData;

const ROOT_W = 176;
const RELAY_W = 190;
const HOP_W = 296;
const HOP_H = 166;
const COL_GAP = 476;
const ROW_GAP = 204;

const ControlRootNode = memo(function ControlRootNode({ data }: NodeProps<ControlRootNodeData>) {
  return (
    <div className="relative w-[176px] rounded-xl border border-accent/45 bg-accent-soft px-3.5 py-3 shadow-xs">
      <div className="flex items-center gap-2 text-accent">
        <Network className="size-4 shrink-0" />
        <div className="min-w-0">
          <div className="text-xs font-bold leading-tight">PenAI</div>
          <div className="text-[10px] font-medium text-ink-2">本地代理入口</div>
        </div>
      </div>
      <div className="mt-2 flex items-center justify-between border-t border-accent/20 pt-1.5 font-mono text-[10px] text-ink-3">
        <span>{data.hopCount} 个跳板点</span>
        <span>{data.activeCount}/{data.totalSessions} 活跃</span>
      </div>
      <Handle
        id="right"
        type="source"
        position={Position.Right}
        className="!size-2 !bg-accent"
      />
    </div>
  );
});

const RelayHopNode = memo(function RelayHopNode({ data }: NodeProps<RelayHopNodeData>) {
  return (
    <div
      className={cn(
        "relative w-[190px] rounded-xl border px-3 py-2.5 shadow-xs",
        data.active ? "border-accent/45 bg-surface" : "border-line bg-surface/90",
      )}
    >
      <Handle id="left" type="target" position={Position.Left} className="!size-2 !bg-accent" />
      <div className="flex items-center justify-between text-[10px] text-ink-3">
        <span className="inline-flex items-center gap-1 font-medium text-accent">
          <Server className="size-3" />
          传输中继 #{data.hopOrder}
        </span>
      </div>
      <div className="mt-1 truncate font-mono text-xs font-bold text-ink" title={data.label}>
        {data.label}
      </div>
      {data.sublabel && (
        <div className="mt-0.5 truncate font-mono text-[10px] text-ink-3" title={data.sublabel}>
          {data.sublabel}
        </div>
      )}
      <Handle id="right" type="source" position={Position.Right} className="!size-2 !bg-accent" />
    </div>
  );
});

const EgressHopNode = memo(function EgressHopNode({ data }: NodeProps<EgressHopNodeData>) {
  const { group, hopDepth, isSelected, nodesById, onSelect } = data;
  const { route } = group;
  const active = isTunnelActive(route);
  const verMeta = tunnelVerificationMeta(route.verification_state);
  const selectors = route.reachable_targets ?? [];
  const selVerify = route.selector_verification ?? {};
  const label = tunnelRouteName(route);

  return (
    <div style={{ width: HOP_W }}>
      <Handle id="left" type="target" position={Position.Left} className="!size-2 !bg-accent" />
      <button
        type="button"
        aria-pressed={isSelected}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(group);
        }}
        className={cn(
          "flex w-full cursor-pointer flex-col gap-2 rounded-xl border p-3 text-left transition-all shadow-card",
          isSelected
            ? "border-accent bg-surface ring-2 ring-accent/40 shadow-md"
            : active
              ? "border-sky-500/45 bg-surface hover:border-accent"
              : "border-line bg-surface/95 hover:border-line-strong",
        )}
      >
        {/* 头部：跳数级别 + 协议 + 在线状态 */}
        <div className="flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 font-mono text-[9.5px] font-semibold shrink-0",
                active
                  ? "bg-sky-500/15 text-sky-700 dark:text-sky-300"
                  : "bg-canvas text-ink-2 border border-line",
              )}
            >
              <RadioTower className="size-2.5" />
              第 {hopDepth} 跳
            </span>
            <span className="truncate rounded border border-line bg-canvas px-1.5 py-0.5 font-mono text-[9.5px] text-ink-2">
              {tunnelRouteLabel(route)}
            </span>
          </div>
          <span
            className={cn(
              "inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[9.5px] font-medium shrink-0",
              verMeta.tone === "ok" && "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
              verMeta.tone === "warn" && "bg-amber-500/10 text-amber-700 dark:text-amber-300",
              verMeta.tone === "danger" && "bg-rose-500/10 text-rose-700 dark:text-rose-300",
              verMeta.tone === "idle" && "bg-canvas text-ink-3 border border-line",
            )}
          >
            <ShieldCheck className="size-2.5 shrink-0" />
            校验: {verMeta.label}
          </span>
        </div>

        {/* 主体：主机名称与会话/端口监听 */}
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={cn(
                "size-2 rounded-full shrink-0",
                active ? "bg-emerald-500 animate-pulse" : "bg-ink-3",
              )}
            />
            <span className="truncate font-mono text-sm font-bold text-ink" title={label}>
              {label}
            </span>
          </div>
          <span className="shrink-0 font-mono text-[10px] text-ink-3">
            {tunnelStatusLabel(route)} · {group.sessions.length} 条会话
          </span>
        </div>

        {/* 代理端口与上级会话声明 */}
        {(route.proxy || route.parent_route_id != null) && (
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-ink-3">
            {route.proxy && (
              <span className="rounded bg-canvas px-1.5 py-0.5 text-ink-2 border border-line">
                {route.proxy}
              </span>
            )}
            {route.parent_route_id != null && (
              <span className="rounded bg-canvas px-1.5 py-0.5 border border-line">
                上级会话 #{route.parent_route_id}
              </span>
            )}
          </div>
        )}

        {/* 解锁覆盖网段（授权选择器） */}
        {selectors.length > 0 && (
          <div className="flex flex-wrap gap-1 border-t border-line/60 pt-1.5">
            {selectors.slice(0, 4).map((sel) => {
              const st = selVerify[sel]?.state;
              return (
                <span
                  key={sel}
                  className={cn(
                    "rounded border px-1.5 py-0.5 font-mono text-[9.5px]",
                    st === "VERIFIED"
                      ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                      : st === "FAILED"
                        ? "border-rose-500/35 bg-rose-500/10 text-rose-700 dark:text-rose-300"
                        : "border-line bg-canvas text-ink-2",
                  )}
                >
                  {sel}
                </span>
              );
            })}
            {selectors.length > 4 && (
              <span className="text-[9.5px] text-ink-3">+{selectors.length - 4}</span>
            )}
          </div>
        )}

        {/* 实测触达目标资产 */}
        <div className="flex items-center justify-between border-t border-line/60 pt-1 text-[10px] text-ink-3">
          <span>
            {group.targets.length ? `实测触达 ${group.targets.length} 个目标` : "暂无连接回执"}
          </span>
          {group.targets.length > 0 && (
            <span className="max-w-[165px] truncate font-mono text-ink-2">
              {group.targets
                .slice(0, 2)
                .map((id) => nodesById.get(id)?.display_value ?? `资产 ${id}`)
                .join(" · ")}
              {group.targets.length > 2 && ` +${group.targets.length - 2}`}
            </span>
          )}
        </div>
      </button>
      <Handle id="right" type="source" position={Position.Right} className="!size-2 !bg-accent" />
    </div>
  );
});

const TunnelFlowEdge = memo(function TunnelFlowEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  data,
}: EdgeProps<TunnelPenetrationEdgeMeta>) {
  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 12,
  });

  const kind = data?.kind ?? "direct";
  const active = Boolean(data?.active);
  const stroke =
    kind === "transport_relay"
      ? active
        ? "#0284c7"
        : "#0ea5e9"
      : kind === "bootstrap"
        ? active
          ? "#7c3aed"
          : "#8b5cf6"
        : active
          ? "var(--accent)"
          : "#64748b";
  const dashArray = kind === "bootstrap" ? "6 4" : !active && kind === "direct" ? "5 4" : undefined;

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          stroke,
          strokeWidth: kind === "transport_relay" ? 2.8 : 2.1,
          strokeDasharray: dashArray,
          opacity: active ? 0.95 : 0.85,
        }}
      />
      {data?.label && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: "absolute",
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: "none",
              borderColor: stroke,
              color: stroke,
            }}
            className="rounded-full border bg-surface/95 px-2 py-0.5 font-mono text-[9.5px] font-semibold shadow-xs whitespace-nowrap"
          >
            {data.label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
});

const TUNNEL_NODE_TYPES = {
  controlRoot: ControlRootNode,
  relayHop: RelayHopNode,
  egressHop: EgressHopNode,
};

const TUNNEL_EDGE_TYPES = {
  tunnelEdge: TunnelFlowEdge,
};

function FitTunnelGraph({ trigger }: { trigger: string }) {
  const { fitView } = useReactFlow();
  useEffect(() => {
    const t = setTimeout(() => {
      fitView({ padding: 0.16, maxZoom: 1, duration: 240 });
    }, 40);
    return () => clearTimeout(t);
  }, [trigger, fitView]);
  return null;
}

export const TunnelCascadeTree = memo(function TunnelCascadeTree({
  groups,
  nodesById,
  selectedKey,
  onSelect,
}: {
  groups: RouteGroup[];
  nodesById: Map<GraphNodeId, AssetGraphNode>;
  selectedKey: string;
  onSelect: (group: RouteGroup) => void;
}) {
  const { nodes, edges, canvasHeight } = useMemo(() => {
    const parentByGroupKey = resolveTunnelDeployParents(groups);
    const totalSessions = groups.reduce((acc, g) => acc + g.sessions.length, 0);
    const activeCount = groups.reduce(
      (acc, g) => acc + g.sessions.filter(isTunnelActive).length,
      0,
    );

    const rfNodes: Node<TunnelFlowNodeData>[] = [];
    const rfEdges: Edge<TunnelPenetrationEdgeMeta>[] = [];

    // 计算每个跳板组在多跳拓扑中的深度（同时兼容 relay_chain 中继与 bootstrap_via 跨段穿透）
    const hopDepthByGroup = new Map<string, number>();
    const resolveDepth = (group: RouteGroup, visiting = new Set<string>()): number => {
      if (hopDepthByGroup.has(group.key)) return hopDepthByGroup.get(group.key)!;
      if (group.route.relay_chain?.length) {
        const d = group.route.relay_chain.length + 1;
        hopDepthByGroup.set(group.key, d);
        return d;
      }
      if (visiting.has(group.key)) return 1;
      visiting.add(group.key);
      const dep = parentByGroupKey.get(group.key);
      const parentGroup = dep ? groups.find((g) => g.key === dep.parentGroupKey) : undefined;
      const d = parentGroup ? resolveDepth(parentGroup, visiting) + 1 : 1;
      hopDepthByGroup.set(group.key, d);
      return d;
    };
    groups.forEach((g) => resolveDepth(g));

    // 按跳数层分组排列
    const groupsByCol = new Map<number, RouteGroup[]>();
    groups.forEach((g) => {
      const col = hopDepthByGroup.get(g.key) ?? 1;
      const list = groupsByCol.get(col) ?? [];
      list.push(g);
      groupsByCol.set(col, list);
    });

    const maxRows = Math.max(1, ...Array.from(groupsByCol.values(), (arr) => arr.length));
    const computedHeight = Math.min(460, Math.max(290, maxRows * ROW_GAP + 90));
    const midY = 40 + ((maxRows - 1) * ROW_GAP) / 2;

    rfNodes.push({
      id: "tunnel-root-penai",
      type: "controlRoot",
      position: { x: 24, y: midY + 24 },
      draggable: false,
      data: {
        kind: "root",
        activeCount,
        totalSessions,
        hopCount: groups.length,
      },
    });

    const baseX = 24 + ROOT_W + 140;
    const nodeIdByGroupKey = new Map<string, string>();
    groups.forEach((g) => {
      nodeIdByGroupKey.set(g.key, `tunnel-hop-${g.firstSessionId}`);
    });

    // 构建共享传输中继节点（如果存在 relay_chain）
    const relayNodesById = new Map<string, { id: string; col: number; label: string; sublabel?: string; active: boolean; order: number; yHints: number[] }>();
    const groupRowIndex = new Map<string, number>();
    groupsByCol.forEach((colGroups) => {
      colGroups.forEach((g, idx) => groupRowIndex.set(g.key, idx));
    });

    groups.forEach((g) => {
      const col = hopDepthByGroup.get(g.key) ?? 1;
      const rowIdx = groupRowIndex.get(g.key) ?? 0;
      const colTotal = groupsByCol.get(col)?.length ?? 1;
      const colStartY = 40 + ((maxRows - colTotal) * ROW_GAP) / 2;
      const y = colStartY + rowIdx * ROW_GAP;
      const x = baseX + (col - 1) * COL_GAP;
      const nodeId = nodeIdByGroupKey.get(g.key)!;
      const active = isTunnelActive(g.route);
      const direction = tunnelTransportDirection(g.route);
      const dirTag =
        direction === "callback"
          ? "⇄ 反向回连"
          : direction === "forward"
            ? "→ 正向转发"
            : "→ 隧道";

      rfNodes.push({
        id: nodeId,
        type: "egressHop",
        position: { x, y },
        data: {
          kind: "egress",
          group: g,
          hopDepth: col,
          isSelected: g.key === selectedKey,
          nodesById,
          onSelect,
        },
      });

      const hops = [...(g.route.relay_chain || [])].reverse();
      if (hops.length > 0) {
        let prevId = "tunnel-root-penai";
        hops.forEach((hop, idx) => {
          const hopLabel =
            (hop.node_id != null && nodesById.get(hop.node_id)?.display_value) ||
            hop.display_value ||
            hop.host ||
            `能力 #${hop.capability_id}`;
          const relayKey = `relay:${hop.node_id ?? hop.capability_id ?? hopLabel}:${idx}`;
          if (!relayNodesById.has(relayKey)) {
            relayNodesById.set(relayKey, {
              id: relayKey,
              col: idx + 1,
              label: hopLabel,
              sublabel: hop.host && hop.host !== hopLabel ? hop.host : undefined,
              active,
              order: idx + 1,
              yHints: [y + 18],
            });
          } else {
            const existing = relayNodesById.get(relayKey)!;
            existing.yHints.push(y + 18);
            if (active) existing.active = true;
          }
          const edgeId = `e-${prevId}-${relayKey}`;
          if (!rfEdges.some((e) => e.id === edgeId)) {
            rfEdges.push({
              id: edgeId,
              source: prevId,
              target: relayKey,
              sourceHandle: "right",
              targetHandle: "left",
              type: "tunnelEdge",
              animated: active,
              markerEnd: { type: MarkerType.ArrowClosed, width: 13, height: 13, color: active ? "#0284c7" : "#0ea5e9" },
              data: {
                kind: "transport_relay",
                label: idx === 0 ? `中继传输 · ${dirTag}` : "中继转发",
                active,
                direction,
              },
            });
          }
          prevId = relayKey;
        });

        rfEdges.push({
          id: `e-${prevId}-${nodeId}`,
          source: prevId,
          target: nodeId,
          sourceHandle: "right",
          targetHandle: "left",
          type: "tunnelEdge",
          animated: active,
          markerEnd: { type: MarkerType.ArrowClosed, width: 13, height: 13, color: active ? "#0284c7" : "#0ea5e9" },
          data: {
            kind: "transport_relay",
            label: `转发至出口 · ${dirTag}`,
            active,
            direction,
          },
        });
      } else {
        const dep = parentByGroupKey.get(g.key);
        const parentNodeId = dep ? nodeIdByGroupKey.get(dep.parentGroupKey) : undefined;
        if (parentNodeId && dep) {
          rfEdges.push({
            id: `e-${parentNodeId}-${nodeId}`,
            source: parentNodeId,
            target: nodeId,
            sourceHandle: "right",
            targetHandle: "left",
            type: "tunnelEdge",
            animated: active,
            markerEnd: { type: MarkerType.ArrowClosed, width: 13, height: 13, color: active ? "#7c3aed" : "#8b5cf6" },
            data: {
              kind: "bootstrap",
              label: `经 #${dep.viaSessionId} 穿透 · ${dirTag}`,
              active,
              direction,
              viaSessionId: dep.viaSessionId,
            },
          });
        } else {
          rfEdges.push({
            id: `e-root-${nodeId}`,
            source: "tunnel-root-penai",
            target: nodeId,
            sourceHandle: "right",
            targetHandle: "left",
            type: "tunnelEdge",
            animated: active,
            markerEnd: { type: MarkerType.ArrowClosed, width: 13, height: 13, color: active ? "#2563eb" : "#64748b" },
            data: {
              kind: "direct",
              label: dirTag,
              active,
              direction,
            },
          });
        }
      }
    });

    relayNodesById.forEach((relay) => {
      const avgY = relay.yHints.reduce((a, b) => a + b, 0) / relay.yHints.length;
      rfNodes.push({
        id: relay.id,
        type: "relayHop",
        position: { x: baseX + (relay.col - 1) * COL_GAP + (HOP_W - RELAY_W) / 2, y: avgY },
        data: {
          kind: "relay",
          label: relay.label,
          sublabel: relay.sublabel,
          hopOrder: relay.order,
          active: relay.active,
        },
      });
    });

    return { nodes: rfNodes, edges: rfEdges, canvasHeight: computedHeight };
  }, [groups, nodesById, selectedKey, onSelect]);

  const layoutKey = `${groups.map((g) => `${g.firstSessionId}:${g.sessions.length}`).join("|")}:${canvasHeight}`;

  return (
    <div
      className="relative overflow-hidden rounded-xl border border-line bg-canvas"
      style={{ height: canvasHeight }}
    >
      <ReactFlowProvider>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={TUNNEL_NODE_TYPES}
          edgeTypes={TUNNEL_EDGE_TYPES}
          fitView
          fitViewOptions={{ padding: 0.16, maxZoom: 1 }}
          minZoom={0.35}
          maxZoom={1.5}
          nodesConnectable={false}
          nodesDraggable={false}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="var(--border)" gap={24} size={1} />
          <Controls showInteractive={false} position="bottom-left" />
          <FitTunnelGraph trigger={layoutKey} />
        </ReactFlow>
      </ReactFlowProvider>
    </div>
  );
});

export function TunnelDirectionLegend() {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-ink-3">
      <span className="inline-flex items-center gap-1">
        <Cable className="size-3 text-accent" />
        多跳穿透拓扑（自左向右展开）
      </span>
      <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400">
        <span className="inline-block w-4 border-t-2 border-current" />
        传输层中继转发
      </span>
      <span className="inline-flex items-center gap-1 text-violet-600 dark:text-violet-400">
        <span className="inline-block w-4 border-t-2 border-dashed border-current" />
        跨段穿透部署（经上级隧道落地）
      </span>
      <span>⇄ 反向回连 / → 正向转发 · 底层建链方向</span>
    </div>
  );
}
