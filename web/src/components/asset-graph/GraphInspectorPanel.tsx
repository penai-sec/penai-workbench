import React, { useEffect, useRef } from "react";
import {
  ArrowRight,
  Cable,
  Copy,
  Crosshair,
  Globe,
  KeyRound,
  Sparkles,
  X,
} from "lucide-react";
import type { GraphNodeId, GraphTunnel } from "../../api/types";
import { cn } from "../../ui/cn";
import { copyToClipboard } from "../../utils/clipboard";
import { formatRouteType } from "../assetGraphMeta";
import type { LayoutEdge, LayoutNode } from "./layout";

interface RelationEdgeListSectionProps {
  direction: "in" | "out";
  edges: LayoutEdge[];
  onSelectEdge?: (edgeId: GraphNodeId) => void;
}

function RelationEdgeListSection({ direction, edges, onSelectEdge }: RelationEdgeListSectionProps) {
  const isInbound = direction === "in";
  const title = isInbound ? `入向关系 (${edges.length})` : `出向关系 (${edges.length})`;
  const subtitle = isInbound ? "记录中的来源节点" : "记录中的目标节点";
  const emptyText = isInbound ? "暂无已记录的入向关系" : "暂无已记录的出向关系";
  const portPrefix = isInbound ? "端口" : "开放端口";

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between font-medium text-ink">
        <span>{title}</span>
        <span className="text-[10.5px] text-ink-3">{subtitle}</span>
      </div>
      {edges.length === 0 ? (
        <div className="rounded-md border border-dashed border-line p-2 text-center text-[11px] text-ink-3">
          {emptyText}
        </div>
      ) : (
        <div className="max-h-40 space-y-1.5 overflow-y-auto">
          {edges.map(({ edge, source, target, meta }) => {
            const peer = isInbound ? source : target;
            return (
              <div
                key={`${direction}-${edge.id}`}
                role={onSelectEdge ? "button" : undefined}
                tabIndex={onSelectEdge ? 0 : undefined}
                onClick={onSelectEdge ? () => onSelectEdge(edge.id) : undefined}
                onKeyDown={
                  onSelectEdge
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onSelectEdge(edge.id);
                        }
                      }
                    : undefined
                }
                className={cn(
                  "space-y-1 rounded-md border border-line bg-canvas p-2 text-[11px]",
                  onSelectEdge && "cursor-pointer transition-colors hover:border-accent/60 hover:bg-hover/40",
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate font-mono font-semibold text-ink">
                    {peer.asset.display_value}
                  </span>
                  <span
                    className="shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold"
                    style={{
                      background: meta.badgeBg,
                      color: meta.badgeColor,
                    }}
                  >
                    {meta.verb}
                  </span>
                </div>
                <div className="text-[10px] leading-snug text-ink-3">{meta.explanation}</div>
                {edge.evidence?.services && (
                  <div className="font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                    {portPrefix}: {edge.evidence.services}
                  </div>
                )}
                {edge.evidence?.route_type && (
                  <div
                    className="inline-flex items-center gap-1 font-mono text-[10px] text-sky-600 dark:text-sky-400"
                    title={String(edge.evidence.route_type)}
                  >
                    <Cable className="size-3" />
                    隧道 {formatRouteType(String(edge.evidence.route_type))}
                  </div>
                )}
                {!isInbound && edge.evidence?.description && (
                  <div className="rounded border border-line/60 bg-surface p-1 text-[10px] text-ink-3">
                    证据: {edge.evidence.description}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface NodeInspectorPanelProps {
  selectedNode: LayoutNode;
  inEdges: LayoutEdge[];
  outEdges: LayoutEdge[];
  selectedNodeTunnels: GraphTunnel[];
  nodeNameById: Map<GraphNodeId, string>;
  naturalLanguageInterpretation: string;
  onClose: () => void;
  onSetAsRoot: (nodeId: GraphNodeId, displayValue: string) => void;
  onSelectEdge?: (edgeId: GraphNodeId) => void;
  onFocusCase?: (caseId: number) => void;
}

function NodeInspectorPanel({
  selectedNode,
  inEdges,
  outEdges,
  selectedNodeTunnels,
  nodeNameById,
  naturalLanguageInterpretation,
  onClose,
  onSetAsRoot,
  onSelectEdge,
  onFocusCase,
}: NodeInspectorPanelProps) {
  const { asset } = selectedNode;
  const aliases = asset.dns_aliases ?? [];
  const services = asset.services ?? [];
  const activeTunnelCount = selectedNodeTunnels.filter((t) =>
    ["ACTIVE", "OPEN"].includes(t.status ?? ""),
  ).length;
  const scrollBodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [asset.id]);

  return (
    <div className="prevent-graph-drag absolute bottom-3 right-3 top-14 z-30 flex w-88 max-w-[calc(100%-24px)] flex-col rounded-xl border border-line bg-surface/95 p-4 shadow-pop backdrop-blur-md animate-in fade-in slide-in-from-right-4 duration-150">
      <div className="flex items-start justify-between gap-2 border-b border-line pb-3">
        <div className="min-w-0">
          <span className="text-[11px] font-medium text-ink-3">链路与资产检查器</span>
          <h4
            className="mt-0.5 truncate font-mono text-sm font-bold text-ink"
            title={asset.display_value}
          >
            {asset.display_value}
          </h4>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-ink-3 hover:bg-hover hover:text-ink"
        >
          <X className="size-4" />
        </button>
      </div>

      <div ref={scrollBodyRef} className="flex-1 space-y-3.5 overflow-y-auto py-3 text-xs">
        {/* 自然语言智能解读 */}
        <div className="rounded-lg border border-accent/20 bg-accent-soft p-3 text-[11.5px] leading-relaxed text-ink">
          <div className="mb-1 flex items-center gap-1.5 font-semibold text-accent">
            <Sparkles className="size-3.5" />
            <span>拓扑事实说明</span>
          </div>
          <p className="text-ink-2">{naturalLanguageInterpretation}</p>
        </div>

        {/* 主机/资产属性 */}
        <div className="grid grid-cols-2 gap-2 rounded-lg border border-line bg-canvas p-2.5">
          <div>
            <span className="text-[10.5px] text-ink-3">所属网段</span>
            <div className="font-mono font-medium text-ink">
              {selectedNode.subnet ?? "尚无接口网段证据"}
            </div>
          </div>
          <div>
            <span className="text-[10.5px] text-ink-3">纳管状态</span>
            <div className="font-medium text-ink">
              {asset.is_managed
                ? "✅ 预置纳管"
                : asset.kind === "HOST"
                  ? "🔍 探测发现（已核实主机）"
                  : "🔍 探测发现"}
            </div>
          </div>
          <div>
            <span className="text-[10.5px] text-ink-3">资产类型</span>
            <div className="font-medium text-ink">{asset.asset_type}</div>
          </div>
          <div>
            <span className="text-[10.5px] text-ink-3">执行权限 / 风险</span>
            <div className="font-medium text-ink">
              {asset.privilege && asset.privilege !== "user"
                ? `权限 ${asset.privilege.toUpperCase()}`
                : asset.roles?.includes("FOOTHOLD") || asset.kind === "HOST"
                  ? `已取得执行权限 (${(asset.privilege || "user").toUpperCase()})`
                  : (asset.proven_vuln_count ?? 0) > 0
                    ? `存在 ${asset.proven_vuln_count} 项已证明漏洞`
                    : asset.risk_score !== null && asset.risk_score !== undefined
                      ? `${Math.round(asset.risk_score * 100)} 分`
                      : "暂未评级"}
            </div>
          </div>
        </div>

        {(asset.proven_vuln_count ?? 0) > 0 && (
          <div className="flex items-center justify-between rounded-lg border border-rose-500/25 bg-rose-500/5 px-3 py-2 text-xs">
            <span className="font-medium text-ink">
              关联已证明突破漏洞: <b className="text-rose-600 dark:text-rose-400">{asset.proven_vuln_count} 项</b>
            </span>
            {onFocusCase && asset.case_ids?.length && (
              <button
                type="button"
                onClick={() => onFocusCase(asset.case_ids![0])}
                className="font-mono text-[11px] font-semibold text-accent hover:underline"
              >
                定位 Case #{asset.case_ids[0]} →
              </button>
            )}
          </div>
        )}

        {/* DNS 解析别名 */}
        {aliases.length > 0 && (
          <div>
            <div className="mb-1.5 flex items-center justify-between font-medium text-ink">
              <span>DNS 解析别名 ({aliases.length})</span>
              <span className="text-[10.5px] text-ink-3">这些域名解析到本主机</span>
            </div>
            <div className="space-y-1">
              {aliases.map((alias) => (
                <div
                  key={`insp-alias-${alias}`}
                  className="flex items-center gap-1.5 rounded-md border border-dashed border-line bg-canvas px-2 py-1.5 font-mono text-[11px] text-ink-2"
                >
                  <Globe className="size-3 shrink-0 text-ink-3" />
                  <span className="truncate">{alias}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {!!asset.interfaces?.length && (
          <section className="space-y-2">
            <h4 className="text-xs font-semibold">已验证网络接口</h4>
            {asset.interfaces.map((item) => (
              <div
                key={`${item.name}:${item.address}`}
                className="rounded border border-line p-2 text-xs"
              >
                <span>{item.name}</span>
                <code className="ml-2">
                  {item.address}/{item.prefix_length}
                </code>
              </div>
            ))}
          </section>
        )}

        {!!asset.access_endpoints?.length && (
          <section className="space-y-2">
            <h4 className="text-xs font-semibold">已验证访问入口</h4>
            {asset.access_endpoints.map((item) => (
              <div
                key={`${item.service_id}:${item.url}`}
                className="break-all rounded border border-line p-2 font-mono text-xs"
              >
                {item.url}
              </div>
            ))}
          </section>
        )}

        {!!asset.unattributed_connections?.length && (
          <details className="rounded border border-line p-2 text-xs">
            <summary>
              早期入口连接 · 来源身份未核实 ({asset.unattributed_connections.length})
            </summary>
            <p className="my-2 text-ink-3">这些回执保留供追溯，不作为已验证主机间的连接。</p>
            {asset.unattributed_connections.map((item) => (
              <div
                key={`${item.action_id}:${item.route_session_id}:${item.target_node_id}:${item.port}`}
                className="py-1 text-ink-2"
              >
                动作 #{item.action_id} · 隧道 #{item.route_session_id} →{" "}
                {nodeNameById.get(item.target_node_id!) ?? `#${item.target_node_id}`}
              </div>
            ))}
          </details>
        )}

        {/* 实测开放服务 */}
        <div>
          <div className="mb-1.5 flex items-center justify-between font-medium text-ink">
            <span>开放服务 ({services.length})</span>
            <span className="text-[10.5px] text-ink-3">端口实测 · ?=指纹待确认</span>
          </div>
          {services.length === 0 ? (
            <div className="rounded-md border border-dashed border-line p-2 text-center text-[11px] text-ink-3">
              暂无实测端口记录
            </div>
          ) : (
            <div className="max-h-40 space-y-1 overflow-y-auto">
              {services.map((svc, idx) => {
                const candidate = svc.status === "CANDIDATE";
                return (
                  <div
                    key={`insp-svc-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-md border border-line bg-canvas px-2 py-1.5 text-[11px]"
                  >
                    <span
                      className={cn(
                        "font-mono font-semibold",
                        candidate
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-emerald-700 dark:text-emerald-400",
                      )}
                    >
                      {svc.port}/{String(svc.transport_protocol ?? "tcp").toLowerCase()}
                      {candidate ? " ?" : ""}
                    </span>
                    <span className="truncate text-right text-ink-2">
                      {svc.application_protocol || "未知协议"}
                      {svc.product ? ` · ${svc.product}` : ""}
                      {svc.version ? ` ${svc.version}` : ""}
                      {candidate ? " · 待指纹确认" : ""}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 跳板隧道会话 */}
        {selectedNodeTunnels.length > 0 && (
          <div>
            <div className="mb-1.5 flex items-center justify-between font-medium text-ink">
              <span>跳板隧道会话 ({selectedNodeTunnels.length})</span>
              <span className="text-[10.5px] text-ink-3">活动 {activeTunnelCount} 条</span>
            </div>
            <div className="max-h-40 space-y-1.5 overflow-y-auto">
              {selectedNodeTunnels.map((t) => (
                <div
                  key={`tunnel-${t.id}`}
                  className="space-y-1 rounded-md border border-sky-500/25 bg-sky-500/5 p-2 text-[11px]"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className="inline-flex items-center gap-1 font-mono font-semibold text-sky-700 dark:text-sky-400"
                      title={t.route_type}
                    >
                      <Cable className="size-3" />
                      {formatRouteType(t.route_type)}
                    </span>
                    <span
                      className={cn(
                        "rounded px-1.5 py-0.5 text-[10px] font-semibold",
                        t.status === "ACTIVE" || t.status === "READY"
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : "bg-hover text-ink-3",
                      )}
                    >
                      {t.status}
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-ink-3">
                    出口: {t.jump_host ?? "未知"} · 协议 {t.endpoint_protocol ?? "-"}
                  </div>
                  {(t.target_node_ids ?? []).length === 0 && (
                    <div className="text-[10px] text-ink-3">尚无该会话成功连接目标的回执</div>
                  )}
                  {(t.target_node_ids ?? []).length > 0 && (
                    <div className="text-[10px] leading-snug text-ink-2">
                      可达目标：
                      {(t.target_node_ids ?? [])
                        .map((id) => nodeNameById.get(id) ?? `#${id}`)
                        .join("、")}
                    </div>
                  )}
                  {(t.reachable_targets ?? []).length > 0 && (
                    <div className="font-mono text-[10px] leading-snug text-ink-3">
                      授权目标（不代表已连通）: {(t.reachable_targets ?? []).join(", ")}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <RelationEdgeListSection direction="in" edges={inEdges} onSelectEdge={onSelectEdge} />
        <RelationEdgeListSection direction="out" edges={outEdges} onSelectEdge={onSelectEdge} />
      </div>

      {/* 底部重设起点动作 */}
      <div className="flex gap-2 border-t border-line pt-3">
        <button
          type="button"
          onClick={() => onSetAsRoot(asset.id, asset.display_value)}
          className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-on-accent shadow-sm transition-colors hover:bg-accent-hover"
        >
          <Crosshair className="size-3.5" />
          <span>以此为起点辐射展开</span>
        </button>
        <button
          type="button"
          onClick={() => {
            void copyToClipboard(asset.display_value, "资产标识");
          }}
          className="flex items-center justify-center rounded-lg border border-line bg-canvas p-1.5 text-ink-2 transition-colors hover:bg-hover hover:text-ink"
          title="复制资产"
        >
          <Copy className="size-4" />
        </button>
      </div>
    </div>
  );
}

function EdgeInspectorPanel({
  selectedEdge,
  onClose,
}: {
  selectedEdge: LayoutEdge;
  onClose: () => void;
}) {
  const { edge, source, target, meta, tunnelInfo, tunnelStyle } = selectedEdge;
  const scrollBodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollBodyRef.current) {
      scrollBodyRef.current.scrollTop = 0;
    }
  }, [edge.id]);

  return (
    <div className="prevent-graph-drag absolute bottom-3 right-3 top-14 z-30 flex w-88 max-w-[calc(100%-24px)] flex-col rounded-xl border border-line bg-surface/95 p-4 shadow-pop backdrop-blur-md animate-in fade-in slide-in-from-right-4 duration-150">
      <div className="flex items-start justify-between gap-2 border-b border-line pb-3">
        <div className="min-w-0">
          <span className="text-[11px] font-medium text-ink-3">连通关系事实分析</span>
          <div className="mt-0.5 flex items-center gap-1.5 font-mono text-xs font-bold text-ink">
            <span className="truncate">{source.asset.display_value}</span>
            <ArrowRight className="size-3.5 shrink-0 text-ink-3" />
            <span className="truncate">{target.asset.display_value}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-ink-3 hover:bg-hover hover:text-ink"
        >
          <X className="size-4" />
        </button>
      </div>

      <div ref={scrollBodyRef} className="flex-1 space-y-3.5 overflow-y-auto py-3 text-xs">
        <div
          className="rounded-lg border p-3"
          style={{
            backgroundColor: tunnelStyle?.bg ?? meta.badgeBg,
            borderColor: tunnelStyle?.border ?? meta.badgeColor,
          }}
        >
          <div className="flex items-center justify-between">
            <span
              className="text-sm font-bold"
              style={{ color: tunnelStyle?.stroke ?? meta.badgeColor }}
            >
              {meta.verb}
            </span>
            {tunnelInfo.isTunnel && (
              <span
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-on-accent"
                style={{ backgroundColor: tunnelStyle?.stroke ?? meta.badgeColor }}
              >
                <Cable className="size-3" />
                {tunnelInfo.label}
              </span>
            )}
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-ink-2">{meta.explanation}</p>
        </div>

        {tunnelInfo.isTunnel && (
          <div className="space-y-1.5 rounded-lg border border-line bg-canvas p-2.5 text-[11px]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-ink">
              <Cable className="size-3.5 text-sky-600 dark:text-sky-400" />
              <span>隧道链路参数</span>
            </div>
            {tunnelInfo.sessionId && (
              <div className="flex justify-between">
                <span className="text-ink-3">会话编号:</span>
                <span className="font-mono font-bold text-ink">#{tunnelInfo.sessionId}</span>
              </div>
            )}
            {tunnelInfo.protocol && (
              <div className="flex justify-between">
                <span className="text-ink-3">隧道协议:</span>
                <span className="font-mono text-ink">{tunnelInfo.protocol}</span>
              </div>
            )}
            {edge.evidence?.jump_host && (
              <div className="flex justify-between">
                <span className="text-ink-3">跳板出口:</span>
                <span className="font-mono text-ink">{String(edge.evidence.jump_host)}</span>
              </div>
            )}
            {tunnelStyle && (
              <div className="flex items-center justify-between">
                <span className="text-ink-3">链路色标:</span>
                <span className="inline-flex items-center gap-1 font-mono text-[10.5px]">
                  <span
                    className="size-2 rounded-full"
                    style={{ backgroundColor: tunnelStyle.stroke }}
                  />
                  {tunnelStyle.name}
                </span>
              </div>
            )}
          </div>
        )}

        {edge.relation_type === "CREDENTIAL_REUSE" && (
          <div className="space-y-1.5 rounded-lg border border-line bg-canvas p-2.5 text-[11px]">
            <div className="mb-1 flex items-center gap-1.5 font-semibold text-ink">
              <KeyRound className="size-3.5 text-rose-600 dark:text-rose-400" />
              <span>复用凭据详情</span>
            </div>
            {edge.evidence?.credential_name && (
              <div className="flex justify-between">
                <span className="text-ink-3">凭据名称:</span>
                <span
                  className="max-w-[180px] truncate text-right font-medium text-ink"
                  title={String(edge.evidence.credential_name)}
                >
                  {String(edge.evidence.credential_name)}
                </span>
              </div>
            )}
            {edge.evidence?.username && (
              <div className="flex justify-between">
                <span className="text-ink-3">授权账号:</span>
                <span className="font-mono font-bold text-ink">
                  {String(edge.evidence.username)}
                </span>
              </div>
            )}
            {edge.evidence?.credential_type && (
              <div className="flex justify-between">
                <span className="text-ink-3">凭据类型:</span>
                <span className="font-mono text-ink">{String(edge.evidence.credential_type)}</span>
              </div>
            )}
          </div>
        )}

        {Boolean(
          edge.evidence?.original_target_domain || edge.evidence?.original_source_domain,
        ) && (
          <div className="space-y-1.5 rounded-lg border border-line bg-canvas p-2.5 text-[11px]">
            <span className="font-semibold text-ink">关联域名别名</span>
            {edge.evidence?.original_source_domain && (
              <div className="flex justify-between">
                <span className="text-ink-3">源端别名:</span>
                <span className="font-mono text-ink">
                  {String(edge.evidence.original_source_domain)}
                </span>
              </div>
            )}
            {edge.evidence?.original_target_domain && (
              <div className="flex justify-between">
                <span className="text-ink-3">目标别名:</span>
                <span className="font-mono text-ink">
                  {String(edge.evidence.original_target_domain)}
                </span>
              </div>
            )}
          </div>
        )}

        {edge.evidence?.services && (
          <div className="space-y-1 rounded-lg border border-line bg-canvas p-2.5 text-[11px]">
            <span className="font-semibold text-ink">端到端开放端口</span>
            <div className="font-mono leading-relaxed text-emerald-600 dark:text-emerald-400">
              {String(edge.evidence.services)}
            </div>
          </div>
        )}

        {Boolean(edge.evidence?.description || edge.evidence?.note) && (
          <div className="space-y-1 rounded-lg border border-line bg-canvas p-2.5 text-[11px]">
            <span className="font-semibold text-ink">观测证据</span>
            <p className="whitespace-pre-wrap leading-relaxed text-ink-2">
              {String(edge.evidence?.description || edge.evidence?.note)}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export interface GraphInspectorPanelProps {
  selectedNode: LayoutNode | null;
  selectedEdge: LayoutEdge | null;
  inEdges: LayoutEdge[];
  outEdges: LayoutEdge[];
  selectedNodeTunnels: GraphTunnel[];
  nodeNameById: Map<GraphNodeId, string>;
  naturalLanguageInterpretation: string;
  onCloseNode: () => void;
  onCloseEdge: () => void;
  onSetAsRoot: (nodeId: GraphNodeId, displayValue: string) => void;
  onSelectEdge?: (edgeId: GraphNodeId) => void;
  onFocusCase?: (caseId: number) => void;
}

export function GraphInspectorPanel({
  selectedNode,
  selectedEdge,
  inEdges,
  outEdges,
  selectedNodeTunnels,
  nodeNameById,
  naturalLanguageInterpretation,
  onCloseNode,
  onCloseEdge,
  onSetAsRoot,
  onSelectEdge,
  onFocusCase,
}: GraphInspectorPanelProps) {
  if (selectedNode) {
    return (
      <NodeInspectorPanel
        selectedNode={selectedNode}
        inEdges={inEdges}
        outEdges={outEdges}
        selectedNodeTunnels={selectedNodeTunnels}
        nodeNameById={nodeNameById}
        naturalLanguageInterpretation={naturalLanguageInterpretation}
        onClose={onCloseNode}
        onSetAsRoot={onSetAsRoot}
        onSelectEdge={onSelectEdge}
        onFocusCase={onFocusCase}
      />
    );
  }
  if (selectedEdge) {
    return <EdgeInspectorPanel selectedEdge={selectedEdge} onClose={onCloseEdge} />;
  }
  return null;
}
