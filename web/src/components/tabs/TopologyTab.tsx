import { useCallback, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Cable, Layers, List, Network, Power, RefreshCw, Server, Waypoints } from "lucide-react";
import api from "../../api/client";
import { apiErrorMessage } from "../../api/errors";
import type { AssetGraphData, AssetGraphNode, GraphNodeId, GraphTunnel } from "../../api/types";
import { Button, ConfirmButton, EmptyState, ErrorState, Spinner, StatusPill, fmtTime, toast } from "../../ui";
import { cn } from "../../ui/cn";
import { AssetRelationGraphView } from "../AssetRelationGraph";
import { WeightedPathBanner } from "../WeightedPathBanner";
import {
  TunnelCascadeTree,
  TunnelDirectionLegend,
  buildRouteGroups,
  isTunnelActive,
  resolveTunnelDeployParents,
  tunnelRouteLabel,
  tunnelRouteName,
  tunnelStatusLabel,
  tunnelTransportDirection,
  tunnelVerificationMeta,
  type RouteGroup,
} from "../topology/TunnelCascadeTree";

type NodesById = Map<GraphNodeId, AssetGraphNode>;
type RoutesById = Map<number, GraphTunnel>;

function RouteInspector({
  taskId,
  group,
  nodes,
  routes,
}: {
  taskId: number;
  group: RouteGroup;
  nodes: NodesById;
  routes: RoutesById;
}) {
  const queryClient = useQueryClient();
  const [sessionId, setSessionId] = useState<number | null>(null);
  const route = group.sessions.find((session) => session.id === sessionId) ?? group.route;
  const targets = route.target_node_ids ?? [];
  const selectors = route.reachable_targets ?? [];
  const selectorVerification = route.selector_verification ?? {};
  const networks =
    route.source_node_id != null ? nodes.get(route.source_node_id)?.networks ?? [] : [];
  const invalidate = () => void queryClient.invalidateQueries({ queryKey: ["task-tunnels", taskId] });
  const verifyMutation = useMutation({
    mutationFn: () =>
      api.post<{ verification_state?: string }>(`/api/tasks/${taskId}/routes/${route.id}/verify`),
    onSuccess: (res) => {
      toast.success(
        `隧道 #${route.id} 探测完成：${tunnelVerificationMeta(res.data?.verification_state).label}`,
      );
      invalidate();
    },
    onError: (error) => toast.error(apiErrorMessage(error, "隧道探测失败")),
  });
  const closeMutation = useMutation({
    mutationFn: () => api.post(`/api/tasks/${taskId}/routes/${route.id}/close`),
    onSuccess: () => {
      toast.success(`隧道 #${route.id} 已关闭`);
      invalidate();
    },
    onError: (error) => toast.error(apiErrorMessage(error, "关闭隧道失败")),
  });
  const active = isTunnelActive(route);
  const verMeta = tunnelVerificationMeta(route.verification_state);
  return (
    <div className="mt-3 overflow-hidden rounded-lg border border-line bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <Cable className="size-4 text-accent" />
          <h4 className="text-sm font-semibold text-ink">{tunnelRouteName(route)}</h4>
          <StatusPill tone={active ? "run" : "idle"} label={tunnelStatusLabel(route)} pulse={false} />
          {route.verification_state && (
            <span className="rounded border border-line bg-canvas px-1.5 py-0.5 text-[11px] text-ink-2">
              校验: {verMeta.label}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            disabled={!active || verifyMutation.isPending}
            onClick={() => verifyMutation.mutate()}
          >
            <RefreshCw className={cn("size-3.5", verifyMutation.isPending && "animate-spin")} />
            立即探测
          </Button>
          <ConfirmButton
            size="sm"
            variant="danger"
            disabled={!active || closeMutation.isPending}
            confirm={{
              title: `关闭隧道 #${route.id}`,
              description: "关闭后依赖该代理的后续扫描链路将断开连接。",
              confirmText: "关闭隧道",
              danger: true,
            }}
            onConfirm={() => void closeMutation.mutateAsync()}
          >
            <Power className="size-3.5" />
            关闭隧道
          </ConfirmButton>
          <label className="flex items-center gap-2 text-xs text-ink-2">
            会话
            <select
              className="max-w-56 rounded border border-line bg-canvas px-2 py-1 font-mono"
              value={route.id}
              onChange={(event) => setSessionId(Number(event.target.value))}
            >
              {group.sessions.map((session) => (
                <option key={session.id} value={session.id}>
                  #{session.id} · {tunnelStatusLabel(session)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      <dl className="grid gap-4 px-4 py-3 text-xs text-ink-2 sm:grid-cols-2 xl:grid-cols-3">
        <div>
          <dt className="mb-1.5 font-semibold text-ink">隧道会话</dt>
          <dd>{tunnelRouteLabel(route)}</dd>
          {route.proxy && (
            <dd className="mt-1">
              本地代理监听 <span className="font-mono">{route.proxy}</span>
            </dd>
          )}
          {route.parent_route_id != null && (
            <dd className="mt-1">
              依赖上级隧道 <span className="font-mono">#{route.parent_route_id}</span>
            </dd>
          )}
          {route.created_at && <dd className="mt-1">建立 {fmtTime(route.created_at)}</dd>}
          {route.last_used_at && <dd className="mt-1">最近使用 {fmtTime(route.last_used_at)}</dd>}
          {route.expires_at && <dd className="mt-1">到期 {fmtTime(route.expires_at)}</dd>}
          {route.closed_at && <dd className="mt-1">关闭 {fmtTime(route.closed_at)}</dd>}
          {tunnelTransportDirection(route) === "callback" && (
            <dd className="mt-1 break-all font-mono">
              回连方向{" "}
              {[
                tunnelRouteName(route),
                ...(route.relay_chain ?? []).map(
                  (hop) => hop.display_value || hop.host || `能力 #${hop.capability_id}`,
                ),
                "PenAI",
              ].join(" → ")}
            </dd>
          )}
          {!!route.bootstrap_via?.length && (
            <>
              <dt className="mb-1 mt-3 font-semibold text-ink">客户端部署路径</dt>
              {route.bootstrap_via.map(({ route_session_id, action_id }) => {
                const upstream = routes.get(route_session_id);
                return (
                  <dd key={`${route_session_id}:${action_id}`}>
                    经{upstream ? ` ${tunnelRouteName(upstream)} 的` : ""}会话 #{route_session_id} 部署 · 动作 #{action_id}
                  </dd>
                );
              })}
            </>
          )}
        </div>
        <div>
          <dt className="mb-1.5 font-semibold text-ink">出口发起的实测连接 · {targets.length}</dt>
          <dd className="flex flex-wrap gap-1.5">
            {targets.map((id) => (
              <span key={id} className="rounded bg-accent-soft px-1.5 py-0.5 text-accent">
                {nodes.get(id)?.display_value ?? `资产 ${id}`}
              </span>
            ))}
            {!targets.length && "此会话暂无成功连接回执"}
          </dd>
        </div>
        <div>
          <dt className="mb-1.5 font-semibold text-ink">授权目标选择器</dt>
          <dd className="flex flex-wrap gap-1.5">
            {selectors.map((selector) => {
              const selMeta = selectorVerification[selector];
              const selState = selMeta?.state;
              return (
                <span
                  key={selector}
                  className="inline-flex items-center gap-1 rounded border border-line px-1.5 py-0.5 font-mono"
                >
                  <span>{selector}</span>
                  {selState && (
                    <span className="text-[10px] font-sans text-ink-3">
                      ({tunnelVerificationMeta(selState).label})
                    </span>
                  )}
                </span>
              );
            })}
            {!selectors.length && "未记录"}
          </dd>
          {!!networks.length && (
            <>
              <dt className="mb-1.5 mt-3 font-semibold text-ink">出口接口网段</dt>
              <dd className="flex flex-wrap gap-1.5">
                {networks.map((network) => (
                  <span key={network} className="rounded bg-canvas px-1.5 py-0.5 font-mono">
                    {network}
                  </span>
                ))}
              </dd>
            </>
          )}
        </div>
      </dl>
    </div>
  );
}

export default function TopologyTab({
  taskId,
  projectId,
  terminal = false,
  focusHostId,
  onFocusCase,
}: {
  taskId: number;
  projectId?: number | null;
  terminal?: boolean;
  focusHostId?: string | number | null;
  onFocusCase?: (caseId: number) => void;
}) {
  const [viewMode, setViewMode] = useState<"graph" | "sessions">("graph");
  const [selectedKey, setSelectedKey] = useState("");
  const [highlightedTunnelId, setHighlightedTunnelId] = useState<number | null>(null);
  const sourceUrl = `/api/tasks/${taskId}/topology`;
  const query = useQuery({
    queryKey: ["task-tunnels", taskId],
    queryFn: async () => (await api.get<AssetGraphData>(sourceUrl)).data,
    refetchInterval: terminal ? false : 15000,
  });
  const groups = useMemo(() => buildRouteGroups(query.data?.tunnels ?? []), [query.data?.tunnels]);
  const nodes = useMemo(
    () => new Map(query.data?.nodes.map((node) => [node.id, node])),
    [query.data?.nodes],
  );
  const selected = groups.find((group) => group.key === selectedKey) ?? groups[0];
  const sessions = query.data?.tunnels ?? [];
  const routes = useMemo(
    () => new Map(query.data?.tunnels?.map((route) => [route.id, route])),
    [query.data?.tunnels],
  );
  const activeCount = sessions.filter(isTunnelActive).length;
  const cascadeCount = groups.filter(({ route }) => route.relay_chain?.length).length;
  const deployCascadeCount = useMemo(
    () => resolveTunnelDeployParents(groups).size,
    [groups],
  );

  const handleSelectGroup = useCallback((group: RouteGroup) => {
    setSelectedKey(group.key);
    setHighlightedTunnelId((prev) => (prev === group.route.id ? null : group.route.id));
  }, []);

  const handleSelectTunnelFromGraph = useCallback((tunnelId: number | null) => {
    setHighlightedTunnelId(tunnelId);
    if (tunnelId != null) {
      const matched = groups.find((g) => g.sessions.some((s) => s.id === tunnelId));
      if (matched) setSelectedKey(matched.key);
    }
  }, [groups]);

  return (
    <div className="space-y-6">
      <section>
        <header className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
          <div className="flex flex-wrap items-center gap-2">
            <Waypoints className="size-4 text-accent" />
            <h3 className="text-sm font-semibold text-ink">隧道拓扑</h3>
            {query.data && (
              <span className="text-xs text-ink-3">
                {groups.length} 个跳板路径 · {cascadeCount} 条传输级联 · {deployCascadeCount} 条跨段穿透部署 · {activeCount}/{sessions.length} 条活动会话
              </span>
            )}
          </div>
          <div className="flex items-center gap-1" aria-label="隧道视图">
            <Button
              size="sm"
              variant={viewMode === "graph" ? "primary" : "ghost"}
              aria-pressed={viewMode === "graph"}
              onClick={() => setViewMode("graph")}
            >
              <Layers className="size-3.5" />
              穿透拓扑图
            </Button>
            <Button
              size="sm"
              variant={viewMode === "sessions" ? "primary" : "ghost"}
              aria-pressed={viewMode === "sessions"}
              onClick={() => setViewMode("sessions")}
            >
              <List className="size-3.5" />
              会话列表
            </Button>
          </div>
        </header>
        {query.isPending ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : query.isError ? (
          <ErrorState
            message={apiErrorMessage(query.error, "隧道拓扑加载失败")}
            onRetry={() => void query.refetch()}
          />
        ) : !selected ? (
          <EmptyState title="暂无隧道会话" description="已登记的隧道会话及其中继会显示在此处。" />
        ) : (
          <>
            {viewMode === "graph" ? (
              <>
                <TunnelDirectionLegend />
                <TunnelCascadeTree
                  groups={groups}
                  nodesById={nodes}
                  selectedKey={selected.key}
                  onSelect={handleSelectGroup}
                />
              </>
            ) : (
              <div className="divide-y divide-line rounded-lg border border-line bg-surface">
                {groups.map((group) => (
                  <button
                    key={group.key}
                    type="button"
                    aria-pressed={selected.key === group.key}
                    onClick={() => handleSelectGroup(group)}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-3 px-4 py-3 text-left text-xs hover:bg-canvas",
                      selected.key === group.key && "bg-accent-soft/60",
                    )}
                  >
                    <Server className="size-4 shrink-0 text-accent" />
                    <span className="font-semibold text-ink">{tunnelRouteName(group.route)}</span>
                    <span className="text-ink-3">
                      {tunnelRouteLabel(group.route)} · {group.route.relay_chain?.length || 0} 个中继
                    </span>
                    <span className="ml-auto text-ink-2">{group.sessions.length} 条会话</span>
                  </button>
                ))}
              </div>
            )}
            <RouteInspector
              key={selected.key}
              taskId={taskId}
              group={selected}
              nodes={nodes}
              routes={routes}
            />
          </>
        )}
      </section>

      <WeightedPathBanner plan={query.data?.weighted_shortest_path} compact />

      {query.data && (
        <section>
          <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
            <Network className="size-4 text-accent" />
            本次执行的资产关系
            {highlightedTunnelId != null && (
              <button
                type="button"
                onClick={() => setHighlightedTunnelId(null)}
                className="ml-2 rounded border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[11px] font-medium text-sky-700 dark:text-sky-300 hover:bg-sky-500/20"
              >
                正高亮隧道 #{highlightedTunnelId} · 点击清除
              </button>
            )}
          </h3>
          {projectId ? (
            <AssetRelationGraphView
              data={query.data}
              height={580}
              focusAssetId={focusHostId ?? undefined}
              highlightedTunnelId={highlightedTunnelId}
              onSelectTunnel={handleSelectTunnelFromGraph}
              onFocusCase={onFocusCase}
            />
          ) : (
            <EmptyState title="暂无资产图谱" description="本次执行尚未关联项目资产。" />
          )}
        </section>
      )}
    </div>
  );
}
