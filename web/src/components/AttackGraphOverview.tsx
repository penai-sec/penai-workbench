import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  CheckCircle2,
  Crosshair,
  GitCommit,
  Maximize2,
  Minimize2,
  Network,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import api from "../api/client";
import { apiErrorMessage } from "../api/errors";
import type { AttackGraphResponse } from "../api/types";
import { ErrorState } from "../ui";
import { cn } from "../ui/cn";
import { SimpleSelect } from "./graphui";
import { WeightedPathBanner } from "./WeightedPathBanner";
import { AttackReactFlowView } from "./attack-graph/AttackReactFlowView";
import { AttackTimelineView } from "./attack-graph/AttackTimelineView";
import { HumanActionView } from "./attack-graph/HumanActionView";
import { buildTopology, extractChainStages } from "./attack-graph/projection";
import {
  STATUS_META,
  type ChainStage,
  type GraphNodeData,
  type GraphNodeKind,
  type NodeDetailData,
  type Selection,
  type ViewMode,
} from "./attack-graph/types";
import "reactflow/dist/style.css";
import "./AttackGraphOverview.css";

export { HumanActionView, buildTopology, extractChainStages };
export type {
  ViewMode,
  Selection,
  GraphNodeKind,
  NodeDetailData,
  GraphNodeData,
  ChainStage,
};

/* ================= 主组件 AttackGraphOverview ================= */
export default function AttackGraphOverview({
  projectId,
  taskId,
  terminal = false,
  focusCaseId,
  onFocusHost,
  onFocusCase,
}: {
  projectId: number | "all";
  taskId?: number;
  terminal?: boolean;
  focusCaseId?: number | null;
  onFocusHost?: (hostOrAssetId: string | number) => void;
  onFocusCase?: (caseId: number) => void;
}) {
  const { data, error, isPending, refetch } = useQuery<AttackGraphResponse | null>({
    queryKey: ["attack-graph", projectId, taskId ?? null],
    enabled: projectId !== "all",
    queryFn: ({ signal }) =>
      api
        .get(`/api/attack-graph/projects/${projectId}`, {
          params: taskId ? { task_id: taskId } : undefined,
          signal,
        })
        .then((response) => response.data),
    refetchInterval: terminal ? false : 5000,
  });

  const [activeObjectiveId, setActiveObjectiveId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("graph");
  const [activeStageId, setActiveStageId] = useState<string | null>(null);
  const [focusedTransitionId, setFocusedTransitionId] = useState<number | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreen]);

  // 智能默认选中：优先选择已达成 ACHIEVED，其次 OPEN，绝不默认选已失效
  useEffect(() => {
    if (!data?.objectives.length) return;
    if (!data.objectives.some((item) => item.id === activeObjectiveId)) {
      const preferred =
        data.objectives.find((item) => item.status === "ACHIEVED") ||
        data.objectives.find((item) => item.status === "OPEN") ||
        data.objectives[0];
      setActiveObjectiveId(preferred.id);
    }
  }, [data, activeObjectiveId]);

  const activeObjective = data?.objectives.find((item) => item.id === activeObjectiveId);
  const activeRequirements = useMemo(
    () =>
      (data?.objective_requirements || []).filter(
        (item) => item.objective_id === activeObjectiveId,
      ),
    [data, activeObjectiveId],
  );
  const activePaths = useMemo(
    () => (data?.paths || []).filter((item) => item.objective_id === activeObjectiveId),
    [data, activeObjectiveId],
  );
  const satisfiedCount = activeRequirements.filter(
    (item) => item.satisfied_by_capability_id,
  ).length;

  const { entrypointTitle, stages, isComplete } = useMemo(
    () =>
      data && activeObjective
        ? extractChainStages(data, activeObjective, activePaths)
        : { entrypointTitle: "", stages: [], isComplete: false },
    [data, activeObjective, activePaths],
  );

  useEffect(() => {
    if (!focusCaseId || !stages.length) return;
    const matched = stages.find((s) => s.caseId === focusCaseId);
    if (matched) {
      setActiveStageId(matched.id);
      setFocusedTransitionId(matched.transitionId);
    }
  }, [focusCaseId, stages]);

  const isLongChain = stages.length >= 4;

  if (projectId === "all") {
    return (
      <div className="p-8 text-center text-xs text-ink-3 bg-surface rounded-lg border border-line">
        选择具体项目后查看 Objective 达成链路。
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="bg-surface rounded-lg border border-line p-4">
        <ErrorState message={apiErrorMessage(error, "加载攻击目标链路失败")} onRetry={() => void refetch()} />
      </div>
    );
  }

  if (isPending || !data) {
    return (
      <div className="flex flex-col items-center justify-center p-12 gap-3 bg-surface rounded-lg border border-line">
        <RefreshCw className="size-5 animate-spin text-accent" />
        <span className="text-xs text-ink-2">正在载入攻击目标链路…</span>
      </div>
    );
  }

  if (!data.objectives.length) {
    return (
      <div className="flex flex-col items-center justify-center p-12 gap-2 bg-surface rounded-lg border border-line">
        <Sparkles className="size-8 text-ink-3 opacity-40 mb-1" />
        <div className="text-sm font-semibold text-ink">当前任务尚未登记目标链路</div>
        <div className="text-xs text-ink-3">
          随着渗透测试推进并发现目标，系统将自动绑定并绘制端到端攻击链路。
        </div>
      </div>
    );
  }

  return (
    <section
      className={cn("target-chain-shell min-w-0 max-w-full", isFullscreen && "is-fullscreen")}
    >
      {/* 头部控制与全局目标看板 */}
      <div className="target-chain-header min-w-0 max-w-full">
        <div className="flex flex-wrap items-center justify-between gap-3 min-w-0">
          {/* 左侧：目标选择与标题 */}
          <div className="flex items-center gap-3 min-w-0 flex-1">
            {data.objectives.length > 1 ? (
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs font-medium text-ink-3 shrink-0">选择目标</span>
                <SimpleSelect
                  triggerClassName="h-8 min-w-48 max-w-sm text-xs bg-canvas truncate"
                  value={activeObjectiveId != null ? String(activeObjectiveId) : undefined}
                  onValueChange={(val: string) => setActiveObjectiveId(Number(val))}
                  options={data.objectives.map((obj) => ({
                    value: String(obj.id),
                    label: `[${STATUS_META[obj.status]?.label || obj.status}] ${obj.title}`,
                  }))}
                />
              </div>
            ) : activeObjective ? (
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-accent-soft text-accent shrink-0">
                  <Crosshair className="size-3.5" />
                  终局目标
                </span>
                <span
                  className="text-[13.5px] font-semibold text-ink truncate"
                  title={activeObjective.title}
                >
                  {activeObjective.title}
                </span>
              </div>
            ) : null}

            {activeObjective && (
              <span
                className={cn(
                  "chain-status-tag shrink-0",
                  activeObjective.status === "ACHIEVED"
                    ? "is-success"
                    : activeObjective.status === "INVALIDATED"
                      ? "is-danger"
                      : "is-active",
                )}
              >
                {STATUS_META[activeObjective.status]?.label || activeObjective.status}
              </span>
            )}
          </div>

          {/* 右侧：视图切换器与全屏 */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="chain-view-switcher">
              <button
                type="button"
                className={cn("switcher-btn", viewMode === "graph" && "is-active")}
                onClick={() => setViewMode("graph")}
                title="资产泳道因果拓扑图"
              >
                <Network className="size-3.5" />
                <span>因果拓扑图</span>
              </button>
              <button
                type="button"
                className={cn("switcher-btn", viewMode === "timeline" && "is-active")}
                onClick={() => setViewMode("timeline")}
                title="按执行时序展开复盘故事线"
              >
                <GitCommit className="size-3.5" />
                <span>
                  复盘故事线{" "}
                  {isLongChain && <span className="long-dot" title="长链路推荐此视图" />}
                </span>
              </button>
            </div>

            <button
              type="button"
              className="p-1.5 rounded-md border border-line bg-surface text-ink-3 hover:text-ink hover:bg-hover transition-colors"
              onClick={() => setIsFullscreen((prev) => !prev)}
              title={isFullscreen ? "退出全屏" : "全屏沉浸浏览"}
            >
              {isFullscreen ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            </button>
          </div>
        </div>

        {/* 关键链路指标与步进索引条 */}
        <div className="mt-3 pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3 text-xs min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-ink-2">
              推进进度: <b className="text-ink">{stages.length} 个突破阶段</b>
            </span>
            <span className="text-ink-3">·</span>
            <span className="text-ink-2">
              能力闭合:{" "}
              <b className="text-ok">
                {satisfiedCount}/{activeRequirements.length}
              </b>
            </span>
            {activeObjective?.terminal_evidence_id && (
              <>
                <span className="text-ink-3">·</span>
                <span className="inline-flex items-center gap-1 font-mono text-ok font-semibold">
                  <CheckCircle2 className="size-3.5" />
                  终局 Evidence #{activeObjective.terminal_evidence_id}
                </span>
              </>
            )}
            {data.goal_closure?.state === "CLOSED" && (
              <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-ok/15 text-ok">
                目标已收口闭合
              </span>
            )}
            {data.goal_closure?.state === "WAITING_FOR_PROOF_QUIESCENCE" && (
              <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-warn/15 text-warn">
                证明收口中 ({data.goal_closure.unresolved_case_ids.length} 待裁决)
              </span>
            )}
            {data.goal_closure?.state === "WAITING_FOR_COVERAGE_COMPLETION" && (
              <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-accent/15 text-accent">
                覆盖度补齐中 ({data.goal_closure.coverage_gaps?.length ?? 0} 缺口)
              </span>
            )}
            {data.goal_closure?.state === "OPEN" && (
              <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-surface-subtle text-ink-2">
                推进中 ({data.goal_closure.active_agent_ids.length} 活跃执行)
              </span>
            )}
          </div>

          {stages.length > 0 && (
            <div className="chain-mini-stepper shrink-0">
              <span className="text-[11px] text-ink-3 shrink-0">步骤索引:</span>
              <div className="flex items-center gap-1">
                {stages.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    className={cn(
                      "mini-step-badge",
                      activeStageId === st.id && "is-active",
                      st.proven ? "is-proven" : st.status === "BROKEN" ? "is-broken" : "",
                    )}
                    onClick={() => {
                      setActiveStageId(st.id);
                      if (viewMode === "graph") {
                        setFocusedTransitionId(st.transitionId);
                      } else if (viewMode === "timeline") {
                        const el = document.getElementById(`timeline-${st.id}`);
                        el?.scrollIntoView({ behavior: "smooth", block: "center" });
                      }
                    }}
                    title={`Stage ${st.stepIndex}: ${st.title} (${st.proven ? "已证明" : "验证中"})`}
                  >
                    {st.stepIndex}
                  </button>
                ))}
                <span className="mini-step-arrow">→</span>
                <span
                  className={cn("mini-step-badge is-terminal", isComplete ? "is-proven" : "")}
                  title="终局目标"
                >
                  <Crosshair className="size-3" />
                </span>
              </div>
            </div>
          )}

          <WeightedPathBanner
            plan={data.weighted_shortest_path}
            objectiveAchieved={activeObjective?.status === "ACHIEVED"}
          />
        </div>
      </div>

      {/* 主视图展示区 */}
      <div className="target-chain-body min-w-0 max-w-full overflow-hidden">
        {viewMode === "graph" && activeObjective && (
          <AttackReactFlowView
            data={data}
            objective={activeObjective}
            paths={activePaths}
            isFullscreen={isFullscreen}
            setIsFullscreen={setIsFullscreen}
            focusedTransitionId={focusedTransitionId}
            onFocusHost={onFocusHost}
            onFocusCase={onFocusCase}
          />
        )}

        {viewMode === "timeline" && activeObjective && (
          <AttackTimelineView
            entrypointTitle={entrypointTitle}
            stages={stages}
            objective={activeObjective}
            onFocusHost={onFocusHost}
            onFocusCase={onFocusCase}
          />
        )}
      </div>
    </section>
  );
}
