import React from "react";
import { Cable, Copy, Globe, Layers, Router, ShieldAlert, Sparkles } from "lucide-react";
import { Handle, Position, type NodeProps } from "reactflow";
import type { AssetGraphNode, GraphNodeId, GraphTunnel } from "../../api/types";
import { cn } from "../../ui/cn";
import { copyToClipboard } from "../../utils/clipboard";
import {
  getAssetTypeBadge,
  nodeRoleBadges,
  serviceChipLabel,
} from "../assetGraphMeta";
import {
  NODE_SERVICE_CHIPS,
  NODE_W,
  type FlowLayout,
  type LayoutClusterNode,
  type LayoutNode,
  type LayoutSubnetGroup,
} from "./layout";

export interface AssetFlowNodeData {
  node: LayoutNode;
  isRoot: boolean;
  isSelected: boolean;
  isDimmed: boolean;
  isMatchedSearch: boolean;
  isOnShortestPath?: boolean;
  flowLayout?: FlowLayout;
  nodeTunnels: GraphTunnel[];
  onSelect: (nodeId: GraphNodeId) => void;
  onFocusCase?: (caseId: number) => void;
}

export interface SubnetGroupNodeData {
  group: LayoutSubnetGroup;
}

export interface ClusterNodeData {
  cluster: LayoutClusterNode;
  onExpand: (subnetLabel: string) => void;
}

export const SubnetGroupNode = React.memo(function SubnetGroupNode({ data }: NodeProps<SubnetGroupNodeData>) {
  const { group } = data;
  const hasMetaRow = group.gateways.length > 0 || group.activeTunnels.length > 0;
  return (
    <div
      className={cn(
        "h-full w-full rounded-2xl border px-3.5 py-2.5",
        group.isEntryZone
          ? "border-dashed border-accent/35 bg-accent-soft/15"
          : "border-line-strong/80 bg-surface/40",
      )}
    >
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-mono font-bold text-ink truncate" title={group.label}>
          {group.label}
        </span>
        <span className="shrink-0 rounded bg-canvas px-1.5 py-0.5 font-mono text-[10px] text-ink-3 border border-line">
          {group.nodeCount} 项资产
        </span>
      </div>
      {hasMetaRow && (
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
          {group.gateways.length > 0 && (
            <span
              className="inline-flex items-center gap-1 rounded border border-dashed border-line-strong bg-canvas px-1.5 py-0.5 font-mono text-ink-2 truncate max-w-full"
              title={`本网段关联网关 / 基础设施: ${group.gateways.join(" · ")}`}
            >
              <Router className="size-3 shrink-0 text-ink-3" />
              <span className="truncate">网关 {group.gateways.join(" · ")}</span>
            </span>
          )}
          {group.activeTunnels.length > 0 && (
            <span className="inline-flex items-center gap-1 rounded bg-sky-500/10 px-1.5 py-0.5 font-mono text-sky-700 dark:text-sky-300 border border-sky-500/25 shrink-0">
              <Cable className="size-3 shrink-0" />
              覆盖隧道 {group.activeTunnels.map((t) => `#${t.id}`).join(" ")}
            </span>
          )}
        </div>
      )}
    </div>
  );
});

export const ClusterFlowNode = React.memo(function ClusterFlowNode({ data }: NodeProps<ClusterNodeData>) {
  const { cluster, onExpand } = data;
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onExpand(cluster.subnetLabel);
      }}
      style={{ width: NODE_W }}
      className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-line-strong bg-surface/85 px-3 py-4 text-center transition-colors hover:border-accent hover:bg-accent-soft/30"
    >
      <div className="flex items-center gap-1.5 text-xs font-semibold text-ink">
        <Layers className="size-3.5 text-accent" />
        <span>+{cluster.assets.length} 台同网段普通主机</span>
      </div>
      <div className="font-mono text-[10px] text-ink-3 truncate max-w-full">
        {cluster.assets
          .slice(0, 2)
          .map((a) => a.display_value)
          .join(" · ")}
        {cluster.assets.length > 2 ? " …" : ""}
      </div>
      <span className="text-[10.5px] font-medium text-accent">点击展开全部</span>
    </button>
  );
});

export function GraphNodeCard({
  node,
  isRoot,
  isSelected,
  isDimmed,
  isMatchedSearch,
  isOnShortestPath,
  nodeTunnels,
  onSelect,
  onFocusCase,
}: {
  node: LayoutNode;
  isRoot: boolean;
  isSelected: boolean;
  isDimmed: boolean;
  isMatchedSearch: boolean;
  isOnShortestPath?: boolean;
  nodeTunnels: GraphTunnel[];
  onSelect: (nodeId: GraphNodeId) => void;
  onFocusCase?: (caseId: number) => void;
}) {
  const { asset } = node;
  const badge = getAssetTypeBadge(asset.asset_type);
  const roleBadges = nodeRoleBadges(asset.roles);
  const addresses = (asset.interfaces ?? [])
    .filter((item) => item.asset_id != null)
    .map((item) => item.address);
  const aliases = asset.dns_aliases ?? [];
  const services = asset.services ?? [];
  const isTarget = Boolean(asset.roles?.includes("TARGET"));
  const isUnconfirmed = asset.kind === "ADDRESS" || asset.identity_status === "UNCONFIRMED";
  const priv = asset.privilege;

  return (
    <div
      style={{ width: NODE_W, minHeight: node.height }}
      onClick={(e) => {
        e.stopPropagation();
        onSelect(asset.id);
      }}
      className={cn(
        "group relative flex cursor-pointer flex-col justify-between rounded-xl border bg-surface p-2.5 shadow-card transition-all",
        isUnconfirmed && "border-dashed bg-surface/85",
        isTarget
          ? "border-rose-500/70 ring-1 ring-rose-500/30"
          : isRoot
            ? "border-accent shadow-md ring-2 ring-accent/40"
            : isSelected
              ? "border-accent shadow-pop ring-2 ring-accent"
              : isOnShortestPath
                ? "border-emerald-500/70 ring-1 ring-emerald-500/40"
                : "border-line hover:-translate-y-0.5 hover:border-line-strong hover:shadow-md",
        isDimmed && "opacity-25 grayscale-[25%]",
        isMatchedSearch && "scale-[1.02] border-amber-500 ring-2 ring-amber-500",
      )}
    >
      {/* 起始立足点与渗透角色徽章流式行，避免绝对定位与连线或漏洞徽章重叠 */}
      {(isRoot || roleBadges.length > 0) && (
        <div className="mb-1 flex flex-wrap items-center justify-between gap-1">
          {isRoot ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[9.5px] font-semibold text-on-accent shadow-xs">
              <Sparkles className="size-2.5" />
              <span>{asset.roles?.includes("ENTRY") ? "🎯 起点立足点" : "🎯 观察起点"}</span>
            </span>
          ) : (
            <span />
          )}

          {roleBadges.length > 0 && (
            <div className="flex flex-wrap items-center justify-end gap-1">
              {roleBadges.map((b) => (
                <span
                  key={b.key}
                  title={b.title}
                  className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[9.5px] font-semibold shadow-xs"
                  style={{ color: b.color, background: b.bg, border: `1px solid ${b.color}55` }}
                >
                  {b.icon}
                  <span>{b.label}</span>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 卡片顶部：类型徽章 + 权限 + 风险 */}
      <div className="mt-0.5 flex items-center justify-between gap-1">
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-medium",
            badge.bg,
            badge.border,
            badge.color,
          )}
        >
          {badge.icon}
          <span>{badge.label}</span>
        </span>

        <div className="flex items-center gap-1 text-[10px]">
          {priv && priv !== "user" && (
            <span
              className={cn(
                "rounded px-1.5 py-0.5 font-mono font-bold uppercase",
                priv === "root" || priv === "system"
                  ? "bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/30"
                  : "bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30",
              )}
              title={`已核实主机执行权限: ${priv}`}
            >
              {priv}
            </span>
          )}

          {(asset.proven_vuln_count ?? 0) > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (onFocusCase && asset.case_ids?.length) {
                  onFocusCase(asset.case_ids[0]);
                } else {
                  onSelect(asset.id);
                }
              }}
              className="inline-flex items-center gap-0.5 rounded bg-rose-500/10 px-1 py-0.5 font-mono font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-500/20"
              title={`已证明突破漏洞 ${asset.proven_vuln_count} 个`}
            >
              <ShieldAlert className="size-2.5" />
              {asset.proven_vuln_count}
            </button>
          )}

          {asset.risk_score !== null && asset.risk_score !== undefined && (
            <span
              className={cn(
                "rounded px-1 font-semibold tabular-nums",
                asset.risk_score >= 0.7
                  ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                  : "bg-amber-500/10 text-amber-600 dark:text-amber-400",
              )}
            >
              {Math.round(asset.risk_score * 100)}分
            </span>
          )}
        </div>
      </div>

      {/* 卡片核心主体：资产标识 */}
      <div className="my-1 flex items-center justify-between gap-1">
        <div
          className="truncate font-mono text-[13px] font-bold leading-tight text-ink"
          title={asset.display_value}
        >
          {asset.display_value}
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void copyToClipboard(asset.display_value, `: ${asset.display_value}`);
          }}
          className="p-1 text-ink-3 opacity-0 transition-opacity hover:text-ink group-hover:opacity-100"
          title="复制资产"
        >
          <Copy className="size-3" />
        </button>
      </div>

      {addresses.length > 0 && (
        <div className="line-clamp-2 break-all font-mono text-[10px] leading-snug text-ink-2" title={addresses.join(" · ")}>
          {addresses.join(" · ")}
        </div>
      )}

      {(asset.networks?.length ?? 0) > 0 && (
        <div className="mt-0.5 flex flex-wrap gap-1">
          {asset.networks!.slice(0, 2).map((net) => (
            <span
              key={net}
              className="rounded border border-line bg-canvas px-1 py-px font-mono text-[9.5px] text-ink-3"
            >
              {net}
            </span>
          ))}
          {asset.networks!.length > 2 && (
            <span className="text-[9.5px] text-ink-3">+{asset.networks!.length - 2}</span>
          )}
        </div>
      )}

      {nodeTunnels.length > 0 ? (
        <div
          className="mt-0.5 flex items-center gap-1 text-[9.5px] text-sky-700 dark:text-sky-300"
          title={nodeTunnels
            .map((t) => `#${t.id} ${t.endpoint_protocol ?? t.route_type} · ${t.status}`)
            .join("，")}
        >
          <Cable className="size-3 shrink-0" />
          <span className="truncate">
            活动隧道{" "}
            {nodeTunnels
              .slice(0, 2)
              .map((t) => `#${t.id} ${t.endpoint_protocol ?? "代理"}`)
              .join(" · ")}
            {nodeTunnels.length > 2 ? ` +${nodeTunnels.length - 2}` : ""}
          </span>
        </div>
      ) : (
        (asset.total_tunnel_count ?? 0) > 0 && (
          <div
            className="mt-0.5 flex items-center gap-1 text-[9.5px] text-sky-700/80 dark:text-sky-300/80"
            title={`该跳板主机曾建立 ${asset.total_tunnel_count} 条隧道会话（已关闭）`}
          >
            <Cable className="size-3 shrink-0" />
            <span className="truncate">历史隧道 · 共 {asset.total_tunnel_count} 条会话</span>
          </div>
        )
      )}

      {/* 卡片服务行：DNS 解析别名 + 实测开放端口 */}
      <div className="my-1 flex min-h-[18px] flex-wrap items-center gap-1">
        {aliases.slice(0, 2).map((alias) => (
          <span
            key={`alias-${asset.id}-${alias}`}
            title={`DNS 解析别名：${alias} 解析到本主机`}
            className="inline-flex max-w-[104px] items-center gap-0.5 rounded border border-dashed border-line-strong bg-hover px-1 py-px font-mono text-[9.5px] text-ink-2"
          >
            <Globe className="size-2.5 shrink-0" />
            <span className="truncate">{alias}</span>
          </span>
        ))}
        {aliases.length > 2 && (
          <span className="text-[9.5px] text-ink-3" title={aliases.join(", ")}>
            +{aliases.length - 2} 别名
          </span>
        )}
        {services.length === 0 && aliases.length === 0 ? (
          <span className="text-[10px] italic text-ink-3/70">暂无已关联服务记录</span>
        ) : (
          <>
            {services.slice(0, NODE_SERVICE_CHIPS).map((svc, idx) => {
              const candidate = svc.status === "CANDIDATE";
              return (
                <span
                  key={`svc-${asset.id}-${idx}`}
                  title={[
                    svc.port,
                    svc.transport_protocol,
                    svc.application_protocol,
                    svc.product,
                    svc.version,
                    candidate ? "指纹待确认" : null,
                  ]
                    .filter((v) => v !== null && v !== undefined && v !== "")
                    .join(" / ")}
                  className={cn(
                    "rounded px-1 py-px font-mono text-[9.5px] font-medium",
                    candidate
                      ? "border border-dashed border-amber-500/45 bg-amber-500/10 text-amber-600 dark:text-amber-400"
                      : "border border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
                  )}
                >
                  {serviceChipLabel(svc)}
                  {candidate ? "?" : ""}
                </span>
              );
            })}
            {services.length > NODE_SERVICE_CHIPS && (
              <span
                className="text-[9.5px] text-ink-3"
                title={services.map(serviceChipLabel).join(", ")}
              >
                +{services.length - NODE_SERVICE_CHIPS}
              </span>
            )}
          </>
        )}
      </div>

      {/* 卡片底部：实体身份与度指标 */}
      <div className="flex items-center justify-between border-t border-line/60 pt-1 text-[10.5px] text-ink-3">
        <span className="truncate">
          {asset.identity_status === "UNCONFIRMED"
            ? "主机身份未确认"
            : asset.kind === "HOST"
              ? `${asset.interfaces?.length ?? 0} 个接口`
              : asset.kind === "ACCESS_ENDPOINT"
                ? "已验证服务入口"
                : asset.is_managed
                  ? "预置纳管"
                  : "探测发现"}
        </span>
        <span className="font-mono text-ink-2">
          <span title="指向此节点的主机数">{node.inDegree} 入</span>
          {" · "}
          <span title="此节点可触达的主机数">{node.outDegree} 出</span>
        </span>
      </div>
    </div>
  );
}

export const AssetFlowNode = React.memo(function AssetFlowNode({ data }: NodeProps<AssetFlowNodeData>) {
  const vertical = data.flowLayout === "vertical";
  return (
    <div className="relative">
      <Handle
        type="target"
        position={vertical ? Position.Top : Position.Left}
        className="!size-2 !border !border-surface !bg-accent"
      />
      <GraphNodeCard {...data} />
      <Handle
        type="source"
        position={vertical ? Position.Bottom : Position.Right}
        className="!size-2 !border !border-surface !bg-accent"
      />
    </div>
  );
});
