import { useState } from "react";
import {
  AlertCircle,
  Cable,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  Crosshair,
  ExternalLink,
  Server,
  Zap,
} from "lucide-react";
import type { AttackGraphObjective } from "../../api/types";
import { fmtTime } from "../../ui/format";
import { SeverityBadge } from "../../ui/SeverityBadge";
import { cn } from "../../ui/cn";
import { HumanActionView } from "./HumanActionView";
import type { ChainStage } from "./types";

/* ================= 视图 2：纵向时间线复盘故事线 (Timeline View) ================= */
export function AttackTimelineView({
  entrypointTitle,
  stages,
  objective,
  onFocusHost,
  onFocusCase,
}: {
  entrypointTitle: string;
  stages: ChainStage[];
  objective: AttackGraphObjective;
  onFocusHost?: (hostOrAssetId: string | number) => void;
  onFocusCase?: (caseId: number) => void;
}) {
  const [expandedStages, setExpandedStages] = useState<Record<string, boolean>>({});

  const toggleExpand = (id: string) => {
    setExpandedStages((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="chain-timeline-wrapper min-w-0 max-w-full">
      <div className="chain-timeline-spine" />

      {/* 起始点 */}
      <div className="timeline-node min-w-0 max-w-full">
        <div className="timeline-node-bullet is-entry">
          <Compass className="size-3.5 text-accent" />
        </div>
        <div className="timeline-node-card min-w-0 max-w-full">
          <div className="text-xs font-semibold text-accent">入口与初始环境</div>
          <div className="text-xs text-ink font-medium mt-0.5 break-words">
            {entrypointTitle}
          </div>
          <div className="text-[11px] text-ink-3 mt-1">
            初始授权资产侦察完毕，前置攻击面已锁定。
          </div>
        </div>
      </div>

      {/* 各阶段节点 */}
      {stages.map((stage) => {
        const isExpanded = Boolean(expandedStages[stage.id]);
        const hostTarget = stage.hostId ?? stage.assetId;
        return (
          <div key={stage.id} className="timeline-node min-w-0 max-w-full" id={`timeline-${stage.id}`}>
            <div
              className={cn(
                "timeline-node-bullet shrink-0",
                stage.status === "BROKEN"
                  ? "is-danger"
                  : stage.proven
                    ? "is-proven"
                    : "is-active",
              )}
            >
              {stage.status === "BROKEN" ? (
                <AlertCircle className="size-3.5" />
              ) : stage.proven ? (
                <Check className="size-3.5" />
              ) : (
                <span>{stage.stepIndex}</span>
              )}
            </div>

            <div
              className={cn(
                "timeline-node-card min-w-0 max-w-full",
                stage.status === "BROKEN" && "is-broken",
              )}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-line">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className="chain-step-pill shrink-0">Stage {stage.stepIndex}</span>
                  <span className="text-sm font-semibold text-ink break-words">
                    {stage.title}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <SeverityBadge severity={stage.severity} />
                  <span
                    className={cn(
                      "chain-status-tag",
                      stage.status === "BROKEN"
                        ? "is-danger"
                        : stage.proven
                          ? "is-success"
                          : "is-idle",
                    )}
                  >
                    {stage.status === "BROKEN"
                      ? "路径失效"
                      : stage.proven
                        ? "局部证明成立"
                        : "待验证"}
                  </span>
                </div>
              </div>

              {/* 资产/网段/时间/隧道上下文行 */}
              <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-ink-3">
                {stage.hostLabel && (
                  <button
                    type="button"
                    disabled={!onFocusHost || hostTarget == null}
                    onClick={() => hostTarget != null && onFocusHost?.(hostTarget)}
                    className={cn(
                      "inline-flex items-center gap-1 rounded border border-line bg-canvas px-2 py-0.5 font-mono text-ink-2",
                      onFocusHost && hostTarget != null && "hover:border-accent hover:text-accent cursor-pointer",
                    )}
                    title={stage.ipAddresses?.join(" · ") || stage.hostLabel}
                  >
                    <Server className="size-3 text-accent" />
                    <span>{stage.hostLabel}</span>
                    {!!stage.networks?.length && (
                      <span className="text-ink-3">({stage.networks[0]})</span>
                    )}
                  </button>
                )}
                {stage.routeSessionId && (
                  <span className="inline-flex items-center gap-1 rounded border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 font-mono text-sky-700 dark:text-sky-300">
                    <Cable className="size-3" />
                    经隧道 #{stage.routeSessionId}
                  </span>
                )}
                {stage.actionTimestamp && (
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Clock className="size-3" />
                    {fmtTime(stage.actionTimestamp)}
                  </span>
                )}
                {onFocusCase && (
                  <button
                    type="button"
                    onClick={() => onFocusCase(stage.caseId)}
                    className="ml-auto inline-flex items-center gap-1 font-mono text-accent hover:underline"
                  >
                    <span>Case #{stage.caseId}</span>
                    <ExternalLink className="size-3" />
                  </button>
                )}
              </div>

              {/* 前置依赖来源 */}
              {stage.preconditionItems.length > 0 && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="text-ink-3">前置依赖:</span>
                  {stage.preconditionItems.map((pre, idx) => (
                    <span
                      key={idx}
                      className="rounded border border-line bg-canvas px-2 py-0.5 font-mono text-[10.5px] text-ink-2"
                    >
                      {pre.fromStageIndex ? `依赖 Stage ${pre.fromStageIndex}` : "外部前置"} · {pre.capabilityType}
                    </span>
                  ))}
                </div>
              )}

              {/* 核心产出突破 */}
              <div className="mt-2.5 flex items-start gap-2 bg-accent-soft/40 p-2.5 rounded-md border border-accent/20 min-w-0 max-w-full">
                <Zap className="size-4 text-accent shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-accent">产出能力</span>
                    <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-accent border border-accent/25">
                      {stage.outputCapabilityType}
                    </span>
                  </div>
                  <div className="text-xs text-ink-2 mt-1 break-words leading-relaxed">
                    {stage.outputCapability}
                  </div>
                </div>
              </div>

              {stage.brokenReason && (
                <div className="mt-2 text-xs text-danger bg-danger/10 p-2 rounded border border-danger/20 break-words">
                  {stage.brokenReason}
                </div>
              )}

              <button
                type="button"
                className="mt-3 flex items-center gap-1 text-xs text-accent hover:underline font-medium"
                onClick={() => toggleExpand(stage.id)}
              >
                {isExpanded ? "收起利用细节与约束" : "展开漏洞利用动作及安全约束"}
                <ChevronDown
                  className={cn("size-3.5 transition-transform", isExpanded && "rotate-180")}
                />
              </button>

              {isExpanded && (
                <div className="mt-3 pt-3 border-t border-line space-y-3.5 text-xs min-w-0 max-w-full">
                  {stage.violatedInvariant && (
                    <div className="min-w-0 max-w-full">
                      <div className="text-ink-3 font-medium mb-1">违反安全约束:</div>
                      <div className="text-ink-2 bg-canvas p-2.5 rounded border border-line break-words leading-relaxed">
                        {stage.violatedInvariant}
                      </div>
                    </div>
                  )}

                  {stage.directEffect && (
                    <div className="min-w-0 max-w-full">
                      <div className="text-ink-3 font-medium mb-1">直接攻击效果:</div>
                      <div className="text-ink-2 bg-canvas p-2.5 rounded border border-line break-words leading-relaxed">
                        {stage.directEffect}
                      </div>
                    </div>
                  )}

                  <div className="min-w-0 max-w-full">
                    <div className="text-ink-3 font-medium mb-1.5">触发动作 / 利用过程:</div>
                    <HumanActionView action={stage.triggerAction} />
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* 终局节点 */}
      <div className="timeline-node min-w-0 max-w-full">
        <div className="timeline-node-bullet is-terminal">
          <Crosshair className="size-3.5 text-white" />
        </div>
        <div
          className={cn(
            "timeline-node-card timeline-node-card--terminal min-w-0 max-w-full",
            objective.status === "ACHIEVED" ? "is-achieved" : "is-open",
          )}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="chain-step-pill is-terminal shrink-0">终局目标达成</span>
            <span
              className={cn(
                "chain-status-tag shrink-0",
                objective.status === "ACHIEVED" ? "is-success" : "is-idle",
              )}
            >
              {objective.status === "ACHIEVED" ? "已达成" : "推演中"}
            </span>
          </div>

          <div className="text-sm font-semibold text-ink mt-2 break-words">
            {objective.title}
          </div>

          {objective.terminal_evidence_id && (
            <div className="mt-2.5 inline-flex items-center gap-1.5 text-xs text-ok bg-ok/10 border border-ok/25 px-2.5 py-1 rounded">
              <CheckCircle2 className="size-3.5 shrink-0" />
              <span>终局 Evidence #{objective.terminal_evidence_id} 已录入</span>
            </div>
          )}

          {objective.achieved_at && (
            <div className="text-[11px] text-ink-3 mt-1.5">达成时间: {fmtTime(objective.achieved_at)}</div>
          )}
        </div>
      </div>
    </div>
  );
}
