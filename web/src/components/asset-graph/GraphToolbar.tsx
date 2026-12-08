import React from "react";
import {
  ArrowDown,
  ArrowRight,
  Cable,
  Crosshair,
  DoorOpen,
  Layers,
  Maximize2,
  Minimize2,
  Network,
  RadioTower,
  Route,
  Router,
  Search,
  Terminal,
  X,
} from "lucide-react";
import type { AssetGraphData, GraphNodeId, GraphTunnel } from "../../api/types";
import { cn } from "../../ui/cn";
import { NODE_ROLE_META, TUNNEL_PALETTE, type TunnelStyle } from "../assetGraphMeta";
import type { FlowLayout, IntentView, LayoutMode, RootCandidate } from "./layout";

const INTENT_OPTIONS: ReadonlyArray<{ value: IntentView; label: string; tip: string }> = [
  { value: "both", label: "全向拓扑", tip: "双向关联全览" },
  { value: "outbound", label: "攻击影响面", tip: "从起点出发，能横向打到哪里" },
  { value: "inbound", label: "溯源暴露面", tip: "谁能连通或调用当前资产" },
];

const DEPTH_OPTIONS: ReadonlyArray<{ value: number; label: string }> = [
  { value: 1, label: "1层关系" },
  { value: 2, label: "2层关系" },
  { value: 3, label: "3层关系" },
  { value: Infinity, label: "全网" },
];

const CATEGORY_OPTIONS: ReadonlyArray<{ key: string; label: string }> = [
  { key: "ALL", label: "全部关系" },
  { key: "network", label: "网络/跳板连通" },
  { key: "trust", label: "信任与凭据" },
  { key: "infra", label: "解析与设施" },
];

export interface GraphControlToolbarProps {
  data: AssetGraphData;
  layoutMode: LayoutMode;
  onChangeLayoutMode: (next: LayoutMode) => void;
  intentView: IntentView;
  onChangeIntentView: (next: IntentView) => void;
  flowLayout: FlowLayout;
  onChangeFlowLayout: (next: FlowLayout) => void;
  maxDepth: number;
  onChangeMaxDepth: (next: number) => void;
  rootId: GraphNodeId;
  rootCandidates: RootCandidate[];
  onSelectRoot: (nextId: GraphNodeId) => void;
  searchKeyword: string;
  searchMatchCount?: number | null;
  onChangeSearchKeyword: (next: string) => void;
  highlightShortest: boolean;
  onToggleShortest: () => void;
  hasShortestPath: boolean;
  fullscreen: boolean;
  onFitToView: () => void;
  onToggleFullscreen: () => void;
}

export function GraphControlToolbar({
  data,
  layoutMode,
  onChangeLayoutMode,
  intentView,
  onChangeIntentView,
  flowLayout,
  onChangeFlowLayout,
  maxDepth,
  onChangeMaxDepth,
  rootId,
  rootCandidates,
  onSelectRoot,
  searchKeyword,
  searchMatchCount,
  onChangeSearchKeyword,
  highlightShortest,
  onToggleShortest,
  hasShortestPath,
  fullscreen,
  onFitToView,
  onToggleFullscreen,
}: GraphControlToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface p-2 shadow-xs">
      <div className="flex flex-wrap items-center gap-2">
        {/* 布局模式：网段安全域分组 vs 关系跳数分层 */}
        <div className="flex items-center rounded-lg border border-line bg-canvas p-0.5 text-xs">
          <button
            type="button"
            onClick={() => onChangeLayoutMode("subnet")}
            className={cn(
              "flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              layoutMode === "subnet"
                ? "bg-surface text-accent shadow-sm"
                : "text-ink-3 hover:text-ink",
            )}
            title="按 CIDR 网段安全域分组，突出跨网段桥接主机"
          >
            <Layers className="size-3.5" />
            <span>网段安全域</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeLayoutMode("layered")}
            className={cn(
              "flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
              layoutMode === "layered"
                ? "bg-surface text-accent shadow-sm"
                : "text-ink-3 hover:text-ink",
            )}
            title="按从观察起点出发的证实关系跳数分层"
          >
            <Network className="size-3.5" />
            <span>关系分层</span>
          </button>
        </div>

        {/* 意图视角切换：外拓/溯源/双向 */}
        <div className="flex items-center rounded-lg border border-line bg-canvas p-0.5 text-xs">
          {INTENT_OPTIONS.map(({ value, label, tip }) => (
            <button
              key={value}
              type="button"
              onClick={() => onChangeIntentView(value)}
              title={tip}
              className={cn(
                "rounded-md px-2 py-1 text-xs font-medium transition-colors",
                intentView === value
                  ? "bg-surface text-accent shadow-sm"
                  : "text-ink-3 hover:text-ink",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {/* 流向布局切换 */}
        <div className="flex items-center rounded-lg border border-line bg-canvas p-0.5 text-xs">
          <button
            type="button"
            onClick={() => onChangeFlowLayout("horizontal")}
            className={cn(
              "flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors",
              flowLayout === "horizontal"
                ? "bg-surface text-accent shadow-sm"
                : "text-ink-3 hover:text-ink",
            )}
            title="横向架构流（自左向右）"
          >
            <ArrowRight className="size-3.5" />
            <span>横向流</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeFlowLayout("vertical")}
            className={cn(
              "flex items-center gap-1 rounded-md px-2 py-1 font-medium transition-colors",
              flowLayout === "vertical"
                ? "bg-surface text-accent shadow-sm"
                : "text-ink-3 hover:text-ink",
            )}
            title="纵向层级流（自顶向下）"
          >
            <ArrowDown className="size-3.5" />
            <span>纵向流</span>
          </button>
        </div>

        {/* 跳数过滤 */}
        <div className="flex items-center rounded-lg border border-line bg-canvas p-0.5 text-xs">
          {DEPTH_OPTIONS.map(({ value, label }) => (
            <button
              key={String(value)}
              type="button"
              aria-pressed={maxDepth === value}
              onClick={() => onChangeMaxDepth(value)}
              className={cn(
                "rounded-md px-2 py-1 font-medium transition-colors",
                maxDepth === value
                  ? "bg-surface text-accent shadow-sm"
                  : "text-ink-3 hover:text-ink",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {/* 起点主机选择 */}
        <div className="flex items-center gap-1.5 pl-1 text-xs">
          <span className="font-medium text-ink-3">观察起点:</span>
          <select
            value={String(rootId)}
            onChange={(e) => {
              const nextId = data.nodes.find((node) => String(node.id) === e.target.value)?.id;
              if (nextId !== undefined) onSelectRoot(nextId);
            }}
            className="h-7 max-w-[150px] truncate rounded-md border border-line bg-canvas px-2 text-xs text-ink outline-none"
            title="选择图谱观察起点，不改变实际评估入口"
          >
            {rootCandidates.map((c) => (
              <option key={String(c.id)} value={String(c.id)}>
                {c.display} {c.isSourceEntry ? "(关系起点)" : `(${c.type})`}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 右侧：搜索 + 规划路径高亮 + 视口控制 */}
      <div className="flex flex-wrap items-center gap-1.5">
        {hasShortestPath && (
          <button
            type="button"
            aria-pressed={highlightShortest}
            onClick={onToggleShortest}
            className={cn(
              "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium transition-colors",
              highlightShortest
                ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-line bg-canvas text-ink-3 hover:text-ink",
            )}
            title="高亮加权最短规划路径"
          >
            <Route className="size-3.5" />
            <span>规划路径</span>
          </button>
        )}

        <div className="flex items-center gap-1.5">
          <div className="relative flex items-center">
            <Search className="pointer-events-none absolute left-2 size-3 text-ink-3" />
            <input
              type="text"
              value={searchKeyword}
              onChange={(e) => onChangeSearchKeyword(e.target.value)}
              placeholder="搜索 IP / 域名 / 端口…"
              className="h-7 w-48 rounded-md border border-line bg-canvas pl-6 pr-6 text-xs text-ink transition-all placeholder:text-ink-3 focus:w-56 focus:border-accent focus:outline-none"
            />
            {searchKeyword && (
              <button
                type="button"
                aria-label="清空搜索"
                onClick={() => onChangeSearchKeyword("")}
                className="absolute right-1.5 text-ink-3 hover:text-ink"
              >
                <X className="size-3" />
              </button>
            )}
          </div>
          {searchKeyword.trim() && searchMatchCount != null && (
            <span
              className={cn(
                "rounded-md border px-1.5 py-0.5 text-[11px] font-medium tabular-nums",
                searchMatchCount > 0
                  ? "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                  : "border-line bg-canvas text-ink-3",
              )}
            >
              命中 {searchMatchCount}/{data.nodes.length}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onFitToView}
          className="flex size-7 items-center justify-center rounded-md border border-line bg-canvas text-ink-2 transition-colors hover:bg-hover hover:text-ink"
          title="居中并适应视图"
          aria-label="居中并适应视图"
        >
          <Crosshair className="size-3.5" />
        </button>
        <button
          type="button"
          onClick={onToggleFullscreen}
          className="flex size-7 items-center justify-center rounded-md border border-line bg-canvas text-ink-2 transition-colors hover:bg-hover hover:text-ink"
          title={fullscreen ? "退出全屏" : "全屏查看"}
          aria-label={fullscreen ? "退出全屏" : "全屏查看"}
        >
          {fullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
        </button>
      </div>
    </div>
  );
}

export interface GraphLegendBarProps {
  data: AssetGraphData;
  visibleNodeCount: number;
  visibleEdgeCount: number;
  categoryFilter: string;
  onChangeCategoryFilter: (next: string) => void;
  activeTunnelsList: GraphTunnel[];
  isHistoricalTunnelsOnly?: boolean;
  tunnelStyleMap: Map<string, TunnelStyle>;
  highlightedTunnelId?: number | null;
  fullscreen?: boolean;
  onSelectTunnel?: (tunnelId: number | null) => void;
  onResetMaxDepth: () => void;
}

export function GraphLegendBar({
  data,
  visibleNodeCount,
  visibleEdgeCount,
  categoryFilter,
  onChangeCategoryFilter,
  activeTunnelsList,
  isHistoricalTunnelsOnly = false,
  tunnelStyleMap,
  highlightedTunnelId,
  fullscreen = false,
  onSelectTunnel,
  onResetMaxDepth,
}: GraphLegendBarProps) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-line bg-surface px-3 py-2 text-xs shadow-xs",
        !fullscreen && "pr-28",
      )}
    >
      <div className="flex flex-wrap items-center gap-1">
        <span className="text-[11px] font-medium text-ink-3 mr-1">关系筛选:</span>
        {CATEGORY_OPTIONS.map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => onChangeCategoryFilter(item.key)}
            className={cn(
              "rounded-md px-2 py-0.5 text-[11px] font-medium transition-all",
              categoryFilter === item.key
                ? "bg-accent-soft text-accent"
                : "text-ink-3 hover:text-ink",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="h-3 w-px bg-line" />

      {/* 渗透角色图例 */}
      <div className="flex flex-wrap items-center gap-2.5 text-[11px]">
        <span
          className="inline-flex items-center gap-1 font-medium"
          style={{ color: NODE_ROLE_META.ENTRY.color }}
          title={NODE_ROLE_META.ENTRY.title}
        >
          <DoorOpen className="size-3" />
          入口立足点
        </span>
        <span
          className="inline-flex items-center gap-1 font-medium"
          style={{ color: NODE_ROLE_META.FOOTHOLD.color }}
          title={NODE_ROLE_META.FOOTHOLD.title}
        >
          <Terminal className="size-3" />
          立足点
        </span>
        <span
          className="inline-flex items-center gap-1 font-medium"
          style={{ color: NODE_ROLE_META.PIVOT.color }}
          title={NODE_ROLE_META.PIVOT.title}
        >
          <RadioTower className="size-3" />
          跳板机
        </span>
        <span
          className="inline-flex items-center gap-1 font-medium"
          style={{ color: NODE_ROLE_META.TARGET.color }}
          title={NODE_ROLE_META.TARGET.title}
        >
          <Crosshair className="size-3" />
          终局目标
        </span>
      </div>

      <div className="h-3 w-px bg-line" />

      {/* 连线语义图例 */}
      <div className="flex flex-wrap items-center gap-2.5 text-[11px]">
        <span className="inline-flex items-center gap-1 font-medium text-sky-700 dark:text-sky-300">
          <Cable className="size-3" />
          跳板隧道 (粗实线)
        </span>
        <span className="inline-flex items-center gap-1 font-medium text-sky-700/80 dark:text-sky-300/80">
          <span className="inline-block w-4 border-t-2 border-dashed border-current" />
          历史隧道
        </span>
        <span className="inline-flex items-center gap-1 font-medium text-blue-600 dark:text-blue-400">
          <span className="inline-block w-4 border-t-2 border-current" />
          活跃可达
        </span>
        <span className="inline-flex items-center gap-1 font-medium text-rose-600 dark:text-rose-400">
          <span className="inline-block w-4 border-t-2 border-current" />
          凭据复用
        </span>
        <span className="inline-flex items-center gap-1 font-medium text-ink-3">
          <span className="inline-block w-4 border-t border-dashed border-current" />
          历史连接
        </span>
        <span className="inline-flex items-center gap-1 font-medium text-ink-3">
          <span className="inline-block w-4 border-t border-dotted border-current" />
          同网段推断
        </span>
      </div>

      {activeTunnelsList.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          {activeTunnelsList.map((t) => {
            const style = tunnelStyleMap.get(`session-${t.id}`) ?? TUNNEL_PALETTE[0];
            const selected = highlightedTunnelId === t.id;
            return (
              <button
                key={`legend-tunnel-${t.id}`}
                type="button"
                onClick={() => onSelectTunnel?.(selected ? null : t.id)}
                className={cn(
                  "inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-mono text-[10.5px] transition-all",
                  onSelectTunnel && "cursor-pointer hover:scale-105",
                  selected && "ring-2 ring-accent/40",
                )}
                style={{
                  backgroundColor: style.bg,
                  borderColor: style.border,
                  color: style.text,
                }}
                title={`${isHistoricalTunnelsOnly ? "历史跳板隧道" : "隧道会话"} #${t.id} (${t.route_type}) 出口: ${t.jump_host}（点击高亮对应链路）`}
              >
                <span
                  className="size-2 rounded-full"
                  style={{ backgroundColor: style.stroke }}
                />
                <span className="font-semibold">
                  {t.jump_host ? `${t.jump_host} #${t.id}` : `#${t.id}`}
                </span>
                <span>
                  {isHistoricalTunnelsOnly
                    ? "(历史)"
                    : t.route_type.includes("SOCKS5")
                      ? "SOCKS5"
                      : t.route_type.slice(0, 6)}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="ml-auto flex flex-wrap items-center gap-2 text-[11px] text-ink-3">
        <span>
          显示 {visibleNodeCount} / {data.nodes.length} 项资产 · {visibleEdgeCount} 条关系
        </span>
        {data.summary && (
          <span>
            · 已验证主机 {data.summary.verified_hosts} · 身份未确认 {data.summary.unconfirmed_addresses}
          </span>
        )}
        {(data.network_context?.length ?? 0) > 0 && (
          <span
            className="inline-flex items-center gap-1"
            title="路由下一跳网关，属网络基础设施而非横移目标"
          >
            · <Router className="size-3 shrink-0" />
            <span className="text-ink-2">网关</span>
            <span className="font-mono">
              {(data.network_context ?? []).map((item) => item.address.display_value).join(" · ")}
            </span>
          </span>
        )}
        {visibleNodeCount < data.nodes.length && (
          <button
            type="button"
            className="text-accent hover:underline"
            onClick={onResetMaxDepth}
          >
            查看全网
          </button>
        )}
        {data.nodes.length > 1 && data.edges.length === 0 && (
          <span>已登记资产，尚无已证实的资产间关系</span>
        )}
      </div>
    </div>
  );
}
