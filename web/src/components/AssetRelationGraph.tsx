import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Route } from "lucide-react";
import ReactFlow, {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
} from "reactflow";
import "reactflow/dist/style.css";
import api from "../api/client";
import type { AssetGraphData, GraphNodeId, GraphTunnel } from "../api/types";
import { apiErrorMessage } from "../api/errors";
import { Button, toast } from "../ui";
import { cn } from "../ui/cn";
import { Spinner } from "./graphui";
import { separateNetworkContext } from "./assetGraphProjection";
import {
  HUMAN_RELATION_DICT,
  getRelationMeta,
  NODE_ROLE_META,
  nodeRoleBadges,
  TUNNEL_PALETTE,
  getTunnelInfo,
  resolveEdgeMeta,
  edgeLabel,
  serviceChipLabel,
  extractSubnetInfo,
  getAssetTypeBadge,
  type HumanRelationMeta,
  type TunnelStyle,
  type EdgeTunnelInfo,
} from "./assetGraphMeta";
import {
  buildNodeInterpretation,
  buildTunnelStyleMap,
  computeGraphLayout,
  computeRootCandidates,
  findFocusNodeId,
  getActiveTunnels,
  resolveInitialRootId,
  summarizeLegendTunnels,
  type FlowLayout,
  type IntentView,
  type LayoutMode,
} from "./asset-graph/layout";
import {
  AssetFlowNode,
  ClusterFlowNode,
  SubnetGroupNode,
} from "./asset-graph/GraphNodeCard";
import { AssetFlowEdge, type AssetFlowEdgeData } from "./asset-graph/AssetFlowEdge";
import {
  GraphControlToolbar,
  GraphLegendBar,
} from "./asset-graph/GraphToolbar";
import { GraphInspectorPanel } from "./asset-graph/GraphInspectorPanel";

export {
  HUMAN_RELATION_DICT,
  getRelationMeta,
  NODE_ROLE_META,
  nodeRoleBadges,
  TUNNEL_PALETTE,
  getTunnelInfo,
  resolveEdgeMeta,
  edgeLabel,
  serviceChipLabel,
  extractSubnetInfo,
  getAssetTypeBadge,
  type HumanRelationMeta,
  type TunnelStyle,
  type EdgeTunnelInfo,
};

const NODE_TYPES = {
  assetCard: AssetFlowNode,
  subnetGroup: SubnetGroupNode,
  clusterCard: ClusterFlowNode,
};

const EDGE_TYPES = {
  assetEdge: AssetFlowEdge,
};

export interface AssetRelationGraphProps {
  projectId: number;
  focusAssetId?: number | string;
  height?: number;
  /** 可选同源接口，默认取项目资产关系。 */
  sourceUrl?: string;
}

export default function AssetRelationGraph({
  projectId,
  focusAssetId,
  height = 580,
  sourceUrl,
}: AssetRelationGraphProps) {
  const [data, setData] = useState<AssetGraphData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [revision, setRevision] = useState(0);

  const effectiveUrl = sourceUrl ?? `/api/projects/${projectId}/assets/relations`;
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    api
      .get<AssetGraphData>(effectiveUrl)
      .then(({ data: payload }) => {
        if (alive) setData(payload);
      })
      .catch((err: unknown) => {
        if (alive) setError(err);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [effectiveUrl, revision]);

  if (loading) {
    return (
      <div
        className="flex items-center justify-center rounded-xl border border-line bg-canvas"
        style={{ height }}
      >
        <div className="flex flex-col items-center gap-2.5 text-xs text-ink-3">
          <Spinner className="size-6 text-accent" />
          <span>正在分析资产拓扑与跨网段连通链路…</span>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div role="alert" className="wb-notice is-error">
        {apiErrorMessage(error, "资产图谱读取失败")}
        <Button size="sm" onClick={() => setRevision((value) => value + 1)}>
          重试
        </Button>
      </div>
    );
  }

  if (!data) return null;
  return (
    <div>
      <div className="mb-2 flex justify-end">
        <Button size="sm" onClick={() => setRevision((value) => value + 1)}>
          刷新图谱
        </Button>
      </div>
      <AssetRelationGraphView data={data} focusAssetId={focusAssetId} height={height} />
    </div>
  );
}

export function AssetRelationGraphView({
  data,
  focusAssetId,
  height,
  highlightedTunnelId,
  onSelectTunnel,
  onFocusCase,
}: {
  data: AssetGraphData;
  focusAssetId?: number | string;
  height: number;
  highlightedTunnelId?: number | null;
  onSelectTunnel?: (tunnelId: number | null) => void;
  onFocusCase?: (caseId: number) => void;
}) {
  const projected = useMemo(() => separateNetworkContext(data), [data]);

  if (!projected.nodes.length) {
    return (
      <div
        className="flex items-center justify-center rounded-xl border border-line bg-canvas p-6"
        style={{ height }}
      >
        <div className="max-w-md text-center">
          <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-accent-soft text-accent">
            <Route className="size-6" />
          </div>
          <h4 className="text-sm font-semibold text-ink">暂无可展示资产</h4>
          <p className="mt-1 text-xs leading-relaxed text-ink-3">
            关系由端口连通性探测、跳板隧道、DNS 解析、JS/Swagger 调用、凭据复用等事实证据自动生成，
            供推演横向移动路径与资产暴露面。
          </p>
        </div>
      </div>
    );
  }

  return (
    <ReactFlowProvider>
      <UnifiedAssetGraphInner
        data={projected}
        focusAssetId={focusAssetId}
        height={height}
        highlightedTunnelId={highlightedTunnelId}
        onSelectTunnel={onSelectTunnel}
        onFocusCase={onFocusCase}
      />
    </ReactFlowProvider>
  );
}

function UnifiedAssetGraphInner({
  data,
  focusAssetId,
  height,
  highlightedTunnelId,
  onSelectTunnel,
  onFocusCase,
}: {
  data: AssetGraphData;
  focusAssetId?: number | string;
  height: number;
  highlightedTunnelId?: number | null;
  onSelectTunnel?: (tunnelId: number | null) => void;
  onFocusCase?: (caseId: number) => void;
}) {
  const shellRef = useRef<HTMLDivElement>(null);
  const { fitView } = useReactFlow();
  const [fullscreen, setFullscreen] = useState(false);

  const [layoutMode, setLayoutMode] = useState<LayoutMode>("subnet");
  const [flowLayout, setFlowLayout] = useState<FlowLayout>("horizontal");
  const [intentView, setIntentView] = useState<IntentView>("both");
  const [maxDepth, setMaxDepth] = useState<number>(Infinity);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [selectedNodeId, setSelectedNodeId] = useState<GraphNodeId | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<GraphNodeId | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [expandedSubnets, setExpandedSubnets] = useState<Set<string>>(() => new Set());
  const [highlightShortest, setHighlightShortest] = useState<boolean>(false);

  const rootCandidates = useMemo(() => computeRootCandidates(data), [data]);
  const [rootId, setRootId] = useState<GraphNodeId>(() =>
    resolveInitialRootId(data, rootCandidates, focusAssetId),
  );

  useEffect(() => {
    const focusNodeId = findFocusNodeId(data, focusAssetId);
    if (focusNodeId !== undefined) {
      setRootId(focusNodeId);
      setSelectedNodeId(focusNodeId);
    }
  }, [focusAssetId, data]);

  useEffect(() => {
    if (!data.nodes.some((node) => node.id === rootId)) {
      setRootId(resolveInitialRootId(data, rootCandidates));
    }
  }, [data, rootId, rootCandidates]);

  useEffect(() => {
    const handleFsChange = () => {
      if (document.fullscreenElement === shellRef.current) {
        setFullscreen(true);
      } else if (document.fullscreenElement === null) {
        setFullscreen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setFullscreen(false);
      }
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("fullscreenchange", handleFsChange);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const tunnelStyleMap = useMemo(() => buildTunnelStyleMap(data), [data]);
  const activeTunnelsList = useMemo(() => getActiveTunnels(data.tunnels), [data.tunnels]);
  const legendTunnels = useMemo(() => summarizeLegendTunnels(data.tunnels), [data.tunnels]);

  const highlightedPivotSessionIds = useMemo(() => {
    if (highlightedTunnelId == null) return null;
    const set = new Set<number>([highlightedTunnelId]);
    const matched = (data.tunnels ?? []).find((t) => t.id === highlightedTunnelId);
    if (matched) {
      const pivotKey = matched.source_node_id ?? matched.source_host_id ?? matched.jump_host;
      if (pivotKey != null) {
        (data.tunnels ?? []).forEach((t) => {
          const k = t.source_node_id ?? t.source_host_id ?? t.jump_host;
          if (k === pivotKey) set.add(t.id);
        });
      }
    }
    return set;
  }, [highlightedTunnelId, data.tunnels]);

  const layoutResult = useMemo(
    () =>
      computeGraphLayout({
        data,
        rootId,
        layoutMode,
        intentView,
        maxDepth,
        flowLayout,
        categoryFilter,
        tunnelStyleMap,
        expandedSubnets,
        height,
      }),
    [
      data,
      rootId,
      layoutMode,
      intentView,
      maxDepth,
      flowLayout,
      categoryFilter,
      tunnelStyleMap,
      expandedSubnets,
      height,
    ],
  );

  const selectedNode = useMemo(
    () =>
      selectedNodeId === null
        ? null
        : (layoutResult.nodes.find((n) => n.asset.id === selectedNodeId) ?? null),
    [selectedNodeId, layoutResult],
  );

  const selectedEdge = useMemo(
    () =>
      selectedEdgeId === null
        ? null
        : (layoutResult.edges.find((e) => e.edge.id === selectedEdgeId) ?? null),
    [selectedEdgeId, layoutResult],
  );

  const selectedNodeRelations = useMemo(() => {
    if (!selectedNode) return { inEdges: [], outEdges: [] };
    return {
      inEdges: layoutResult.edges.filter((e) => e.target.asset.id === selectedNode.asset.id),
      outEdges: layoutResult.edges.filter((e) => e.source.asset.id === selectedNode.asset.id),
    };
  }, [selectedNode, layoutResult]);

  const nodeNameById = useMemo(
    () =>
      new Map(
        [...data.nodes, ...(data.network_context ?? []).map((item) => item.address)].map((n) => [
          n.id,
          n.display_value,
        ]),
      ),
    [data],
  );

  const selectedNodeTunnels = useMemo(() => {
    if (!selectedNode) return [] as GraphTunnel[];
    return (data.tunnels ?? [])
      .filter((t) => t.source_node_id === selectedNode.asset.id)
      .sort(
        (a, b) =>
          Number(["ACTIVE", "OPEN", "READY"].includes(b.status ?? "")) -
            Number(["ACTIVE", "OPEN", "READY"].includes(a.status ?? "")) || b.id - a.id,
      );
  }, [data, selectedNode]);

  const searchMatchedIds = useMemo(() => {
    const kw = searchKeyword.trim().toLowerCase();
    if (!kw) return null;
    const matched = new Set<GraphNodeId>();
    data.nodes.forEach((n) => {
      const hitAlias = (n.dns_aliases ?? []).some((a) => a.toLowerCase().includes(kw));
      const hitNet = (n.networks ?? []).some((net) => net.toLowerCase().includes(kw));
      const hitIface = (n.interfaces ?? []).some(
        (iface) =>
          iface.address.toLowerCase().includes(kw) ||
          iface.network.toLowerCase().includes(kw) ||
          iface.name.toLowerCase().includes(kw),
      );
      const hitService = (n.services ?? []).some(
        (svc) =>
          String(svc.port).includes(kw) ||
          (svc.application_protocol || "").toLowerCase().includes(kw) ||
          (svc.product || "").toLowerCase().includes(kw),
      );
      if (
        n.display_value.toLowerCase().includes(kw) ||
        n.asset_type.toLowerCase().includes(kw) ||
        hitAlias ||
        hitNet ||
        hitIface ||
        hitService
      ) {
        matched.add(n.id);
      }
    });
    return matched;
  }, [searchKeyword, data]);

  const connectedNodeIds = useMemo(() => {
    if (selectedNodeId === null) return null;
    const set = new Set<GraphNodeId>([selectedNodeId]);
    layoutResult.edges.forEach((e) => {
      if (e.source.asset.id === selectedNodeId) set.add(e.target.asset.id);
      if (e.target.asset.id === selectedNodeId) set.add(e.source.asset.id);
    });
    return set;
  }, [selectedNodeId, layoutResult]);

  const tunnelHighlightedNodes = useMemo(() => {
    if (highlightedTunnelId == null) return null;
    const t = (data.tunnels ?? []).find((item) => item.id === highlightedTunnelId);
    if (!t) return null;
    const set = new Set<GraphNodeId>();
    if (t.source_node_id != null) set.add(t.source_node_id);
    (t.target_node_ids ?? []).forEach((id) => set.add(id));
    (t.relay_chain ?? []).forEach((hop) => {
      if (hop.node_id != null) set.add(hop.node_id);
    });
    return set.size ? set : null;
  }, [highlightedTunnelId, data.tunnels]);

  const shortestNodeSet = useMemo(() => {
    const s = new Set<string>(
      (data.weighted_shortest_path?.path_node_ids ?? []).map((id) => String(id)),
    );
    const assets = new Set<number>(data.weighted_shortest_path?.path_asset_ids ?? []);
    return { s, assets };
  }, [data.weighted_shortest_path]);

  const handleSelectNode = useCallback(
    (nodeId: GraphNodeId) => {
      setSelectedNodeId((prev) => (prev === nodeId ? null : nodeId));
      setSelectedEdgeId(null);
      if (onSelectTunnel) {
        const active = activeTunnelsList.find((t) => t.source_node_id === nodeId);
        if (active) onSelectTunnel(active.id);
      }
    },
    [onSelectTunnel, activeTunnelsList],
  );

  const rfNodes = useMemo(() => {
    const result: Node[] = [];

    // ReactFlow v11 要求父容器组排在所有子节点前面
    layoutResult.groups.forEach((group) => {
      result.push({
        id: group.id,
        type: "subnetGroup",
        zIndex: -1,
        position: { x: group.x, y: group.y },
        draggable: false,
        selectable: false,
        style: { width: group.width, height: group.height },
        data: { group },
      });
    });

    layoutResult.nodes.forEach((node) => {
      const isRoot = node.asset.id === rootId;
      const isSelected = selectedNodeId === node.asset.id;
      const isConnected = connectedNodeIds?.has(node.asset.id) ?? false;
      const isMatchedSearch = searchMatchedIds?.has(node.asset.id) ?? false;
      const isTunnelHit = tunnelHighlightedNodes?.has(node.asset.id) ?? false;
      const isDimmed =
        (selectedNodeId !== null && !isConnected) ||
        (searchMatchedIds !== null && !isMatchedSearch) ||
        (tunnelHighlightedNodes !== null && !isTunnelHit);
      const isOnShortestPath =
        highlightShortest &&
        Boolean(data.weighted_shortest_path?.reachable) &&
        (shortestNodeSet.s.has(String(node.asset.id)) ||
          Boolean(node.asset.asset_ids?.some((aid) => shortestNodeSet.assets.has(aid))));
      const nodeTunnels = activeTunnelsList.filter((t) => t.source_node_id === node.asset.id);

      result.push({
        id: String(node.asset.id),
        type: "assetCard",
        zIndex: 10,
        position: { x: node.x, y: node.y },
        ...(node.groupId ? { parentNode: node.groupId, extent: "parent" as const } : {}),
        data: {
          node,
          isRoot,
          isSelected,
          isDimmed,
          isMatchedSearch,
          isOnShortestPath,
          flowLayout,
          nodeTunnels,
          onSelect: handleSelectNode,
          onFocusCase,
        },
      });
    });

    layoutResult.clusters.forEach((cluster) => {
      result.push({
        id: cluster.id,
        type: "clusterCard",
        zIndex: 10,
        position: { x: cluster.x, y: cluster.y },
        parentNode: cluster.groupId,
        extent: "parent",
        data: {
          cluster,
          onExpand: (subnetLabel: string) =>
            setExpandedSubnets((prev) => new Set(prev).add(subnetLabel)),
        },
      });
    });

    return result;
  }, [
    layoutResult,
    rootId,
    selectedNodeId,
    connectedNodeIds,
    searchMatchedIds,
    tunnelHighlightedNodes,
    highlightShortest,
    data.weighted_shortest_path,
    shortestNodeSet,
    activeTunnelsList,
    flowLayout,
    handleSelectNode,
    onFocusCase,
  ]);

  const rfEdges: Edge<AssetFlowEdgeData>[] = useMemo(() => {
    const hideNormalLabel = layoutResult.edges.length > 30;
    return layoutResult.edges.map((le) => {
      const isConnectedToSelected =
        selectedNodeId !== null &&
        (le.source.asset.id === selectedNodeId || le.target.asset.id === selectedNodeId);
      const isEdgeSelected = selectedEdgeId === le.edge.id;
      const isTunnelHit =
        highlightedPivotSessionIds != null &&
        ((le.tunnelInfo.sessionId != null &&
          highlightedPivotSessionIds.has(le.tunnelInfo.sessionId)) ||
          Boolean(
            Array.isArray(le.edge.evidence?.route_session_ids) &&
              (le.edge.evidence!.route_session_ids as number[]).some((id) =>
                highlightedPivotSessionIds.has(id),
              ),
          ));
      const isDimmed =
        (selectedNodeId !== null && !isConnectedToSelected && !isEdgeSelected) ||
        (searchMatchedIds !== null &&
          !searchMatchedIds.has(le.source.asset.id) &&
          !searchMatchedIds.has(le.target.asset.id)) ||
        (highlightedTunnelId != null && !isTunnelHit);

      const isHistoricalTunnel = le.isHistorical && le.tunnelInfo.isTunnel && Boolean(le.tunnelStyle);
      const strokeColor =
        highlightShortest && le.isOnShortestPath
          ? "#10b981"
          : le.isInferred
            ? "#94a3b8"
            : isHistoricalTunnel
              ? le.tunnelStyle!.stroke
              : le.isHistorical
                ? "#64748b"
                : le.tunnelStyle?.stroke ?? (le.isPivot ? "#0d9488" : le.meta.badgeColor);

      return {
        id: String(le.edge.id),
        source: String(le.edge.source),
        target: String(le.edge.target),
        type: "assetEdge",
        zIndex: 5,
        animated:
          (highlightShortest && le.isOnShortestPath) ||
          isTunnelHit ||
          (!le.isHistorical && !le.isInferred && le.isPivot),
        markerEnd: {
          type: MarkerType.ArrowClosed,
          width: 14,
          height: 14,
          color: strokeColor,
        },
        data: {
          layoutEdge: le,
          isSelected: isEdgeSelected,
          isDimmed,
          highlightShortest,
          highlightedTunnelId,
          isTunnelHighlighted: isTunnelHit,
          hideNormalLabel,
          onSelectEdge: (edgeId) => {
            setSelectedNodeId(null);
            setSelectedEdgeId(edgeId);
          },
        },
      };
    });
  }, [
    layoutResult.edges,
    selectedNodeId,
    selectedEdgeId,
    searchMatchedIds,
    highlightShortest,
    highlightedTunnelId,
    highlightedPivotSessionIds,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fitView({ padding: 0.18, duration: 280 });
    }, 60);
    return () => clearTimeout(timer);
  }, [layoutMode, flowLayout, maxDepth, rootId, expandedSubnets.size, fullscreen, fitView]);

  const naturalLanguageInterpretation = useMemo(() => {
    if (!selectedNode) return "";
    return buildNodeInterpretation({
      selectedNode,
      inEdges: selectedNodeRelations.inEdges,
      outEdges: selectedNodeRelations.outEdges,
      selectedNodeTunnels,
      rootId,
    });
  }, [selectedNode, selectedNodeRelations, selectedNodeTunnels, rootId]);

  const toggleFullscreen = () => {
    if (fullscreen) {
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
      setFullscreen(false);
      return;
    }
    setFullscreen(true);
    const el = shellRef.current;
    if (el?.requestFullscreen) {
      try {
        const res = el.requestFullscreen();
        if (res && typeof (res as Promise<void>).catch === "function") {
          (res as Promise<void>).catch(() => {
            // 浏览器/容器拒绝 Fullscreen API 时保留 CSS 固定全屏
          });
        }
      } catch {
        // 同步抛出时保留 CSS 固定全屏
      }
    }
  };

  return (
    <div
      ref={shellRef}
      className={cn(
        "flex flex-col gap-2.5",
        fullscreen && "fixed inset-0 z-50 h-screen w-screen bg-canvas p-4",
      )}
    >
      <GraphControlToolbar
        data={data}
        layoutMode={layoutMode}
        onChangeLayoutMode={(next) => {
          setLayoutMode(next);
          setSelectedNodeId(null);
        }}
        intentView={intentView}
        onChangeIntentView={(next) => {
          setIntentView(next);
          setSelectedNodeId(null);
        }}
        flowLayout={flowLayout}
        onChangeFlowLayout={setFlowLayout}
        maxDepth={maxDepth}
        onChangeMaxDepth={(next) => {
          setMaxDepth(next);
          setSelectedNodeId(null);
        }}
        rootId={rootId}
        rootCandidates={rootCandidates}
        onSelectRoot={(nextId) => {
          setRootId(nextId);
          setSelectedNodeId(nextId);
        }}
        searchKeyword={searchKeyword}
        searchMatchCount={searchMatchedIds ? searchMatchedIds.size : null}
        onChangeSearchKeyword={setSearchKeyword}
        highlightShortest={highlightShortest}
        onToggleShortest={() => setHighlightShortest((v) => !v)}
        hasShortestPath={Boolean(data.weighted_shortest_path?.reachable && data.weighted_shortest_path?.steps?.length)}
        fullscreen={fullscreen}
        onFitToView={() => fitView({ padding: 0.18, duration: 300 })}
        onToggleFullscreen={toggleFullscreen}
      />

      {layoutMode === "layered" && layoutResult.stageHeaders.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-3 px-1">
          {layoutResult.stageHeaders.map((h) => (
            <span
              key={`hdr-${h.depth}`}
              className="rounded-md border border-line bg-surface px-2 py-0.5 font-medium text-ink-2"
            >
              {h.label} ({h.nodeCount}项)
            </span>
          ))}
        </div>
      )}

      <div
        className="relative w-full overflow-hidden rounded-xl border border-line bg-canvas"
        style={{ height: fullscreen ? "calc(100vh - 140px)" : height }}
      >
        <ReactFlow
          nodes={rfNodes}
          edges={rfEdges}
          nodeTypes={NODE_TYPES}
          edgeTypes={EDGE_TYPES}
          onEdgeClick={(_event, rfEdge) => {
            const found = layoutResult.edges.find((e) => String(e.edge.id) === rfEdge.id);
            if (found) {
              setSelectedNodeId(null);
              setSelectedEdgeId(found.edge.id);
            }
          }}
          onPaneClick={() => {
            setSelectedNodeId(null);
            setSelectedEdgeId(null);
          }}
          fitView
          fitViewOptions={{ padding: 0.18, maxZoom: 1.05 }}
          minZoom={0.15}
          maxZoom={2}
          nodesConnectable={false}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="var(--border)" gap={22} size={1} />
          <Controls showInteractive={false} position="bottom-left" />
          <MiniMap
            zoomable
            pannable
            position="bottom-right"
            nodeColor={(n) =>
              n.type === "subnetGroup"
                ? "transparent"
                : n.type === "clusterCard"
                  ? "#94a3b8"
                  : "#2563eb"
            }
          />
        </ReactFlow>

        <GraphInspectorPanel
          selectedNode={selectedNode}
          selectedEdge={selectedEdge}
          inEdges={selectedNodeRelations.inEdges}
          outEdges={selectedNodeRelations.outEdges}
          selectedNodeTunnels={selectedNodeTunnels}
          nodeNameById={nodeNameById}
          naturalLanguageInterpretation={naturalLanguageInterpretation}
          onCloseNode={() => setSelectedNodeId(null)}
          onCloseEdge={() => setSelectedEdgeId(null)}
          onSetAsRoot={(nodeId, displayValue) => {
            setRootId(nodeId);
            toast.success(`已重设拓扑起点: ${displayValue}`);
          }}
          onSelectEdge={(edgeId) => {
            setSelectedNodeId(null);
            setSelectedEdgeId(edgeId);
          }}
          onFocusCase={onFocusCase}
        />
      </div>

      <GraphLegendBar
        data={data}
        visibleNodeCount={layoutResult.nodes.length + layoutResult.clusters.reduce((s, c) => s + c.assets.length, 0)}
        visibleEdgeCount={layoutResult.edges.length}
        categoryFilter={categoryFilter}
        onChangeCategoryFilter={setCategoryFilter}
        activeTunnelsList={legendTunnels.items}
        isHistoricalTunnelsOnly={legendTunnels.isHistoricalOnly}
        tunnelStyleMap={tunnelStyleMap}
        highlightedTunnelId={highlightedTunnelId}
        fullscreen={fullscreen}
        onSelectTunnel={onSelectTunnel}
        onResetMaxDepth={() => setMaxDepth(Infinity)}
      />
    </div>
  );
}
