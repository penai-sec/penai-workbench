import { CheckCircle2, Route, ShieldAlert } from "lucide-react";
import type { WeightedAttackPathPlan } from "../api/types";
import { cn } from "../ui/cn";

export function WeightedPathBanner({
  plan,
  objectiveAchieved = false,
  compact = false,
  className,
}: {
  plan?: WeightedAttackPathPlan | null;
  objectiveAchieved?: boolean;
  compact?: boolean;
  className?: string;
}) {
  if (!plan) return null;

  const isAchieved = objectiveAchieved || plan.status === "ACHIEVED";
  const hasSteps = Boolean(plan.steps?.length);
  const hasBlockers = Boolean(plan.blockers?.length);
  const hasTargets = Boolean(plan.target_labels?.length);

  if (plan.status === "NO_OBJECTIVE" || (!isAchieved && !plan.reachable && !hasSteps && !hasBlockers && !hasTargets)) {
    return null;
  }

  if (isAchieved) {
    return (
      <div
        className={cn(
          "w-full rounded-md border border-ok/30 bg-ok/5 px-3 py-2 text-xs text-ink-2",
          className,
        )}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-ok">
            <CheckCircle2 className="size-3.5 shrink-0" />
            <span>终局目标已达成 · 攻击路径已闭环</span>
          </span>
          {hasTargets && (
            <span className="font-mono text-[11px] text-ink">
              目标资产: {plan.target_labels!.join("、")}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "w-full rounded-md border border-line bg-canvas/70 px-3 py-2 text-[11px] text-ink-2 space-y-1",
        compact && "px-3.5 py-2.5 text-xs",
        className,
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
          <Route className="size-3.5 text-accent shrink-0" />
          <span>
            加权最短路径规划
            {hasTargets ? ` → ${plan.target_labels!.join("、")}` : ""}
          </span>
        </span>
        <span
          className={cn(
            "px-1.5 py-0.5 rounded font-medium",
            plan.reachable ? "bg-ok/15 text-ok" : "bg-warn/15 text-warn",
          )}
        >
          {plan.reachable
            ? `可达 · 综合代价 ${Number(plan.total_cost ?? 0).toFixed(1)}`
            : "路径受阻"}
        </span>
        {hasBlockers && (
          <span className="inline-flex items-center gap-1 text-warn">
            <ShieldAlert className="size-3 shrink-0" />
            <span>
              阻塞: {plan.blockers!.map((b) => b.hint || b.detail || b.kind).join("；")}
            </span>
          </span>
        )}
      </div>

      {hasSteps && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {plan.steps!.map((step, index) => (
            <span
              key={`${step.kind}-${index}`}
              title={step.action_hint || step.kind}
              className={cn(
                "inline-flex items-center gap-1 rounded border bg-surface px-1.5 py-0.5 font-mono text-[10px]",
                step.blocker ? "border-warn/40 text-warn" : "border-line text-ink-2",
              )}
            >
              {index > 0 && <span className="text-ink-3">→</span>}
              <span>
                {step.from_label || step.from_node} → {step.to_label || step.to_node}
              </span>
              <span className="text-ink-3">({Number(step.weight ?? 0).toFixed(1)})</span>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
