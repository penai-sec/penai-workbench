import { Cable, Clock, ExternalLink, Server, Zap } from "lucide-react";
import { fmtTime } from "../../ui/format";
import { HumanActionView } from "./HumanActionView";
import type { NodeDetailData } from "./types";

/* ================= 拓扑节点侧边证据详情面板 ================= */
export function AttackNodeDrawer({
  detail,
  onClose,
  onFocusHost,
  onFocusCase,
}: {
  detail: NodeDetailData | null;
  onClose: () => void;
  onFocusHost?: (hostOrAssetId: string | number) => void;
  onFocusCase?: (caseId: number) => void;
}) {
  if (!detail) return null;
  const hostTarget = detail.hostId ?? detail.assetId;

  return (
    <div
      className="graph-node-drawer nowheel nodrag nopan animate-[penai-slide-right_.18s_var(--ease-clean)]"
      onWheel={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
          <div className="graph-node-drawer__head gap-2">
            <span className="text-xs font-bold text-ink">节点详情</span>
            <button
              type="button"
              className="text-xs text-ink-3 hover:text-ink px-2.5 py-1 rounded bg-hover hover:bg-hover transition-colors font-medium"
              onClick={onClose}
            >
              关闭
            </button>
          </div>
          <div className="graph-node-drawer__body space-y-3.5 text-xs">
            <div className="space-y-1">
              <div className="font-bold text-ink text-sm break-words leading-snug">
                {detail.title}
              </div>
              {detail.subtitle && (
                <div className="text-ink-3 text-[11px]">{detail.subtitle}</div>
              )}
            </div>

            {(detail.hostLabel || detail.routeSessionId || detail.caseId || detail.actionTimestamp) && (
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                {detail.hostLabel && (
                  <button
                    type="button"
                    disabled={!onFocusHost || hostTarget == null}
                    onClick={() => hostTarget != null && onFocusHost?.(hostTarget)}
                    className="inline-flex items-center gap-1 rounded border border-line bg-canvas px-2 py-1 font-mono text-ink-2 hover:border-accent hover:text-accent disabled:opacity-80 disabled:cursor-default"
                  >
                    <Server className="size-3 text-accent" />
                    <span>{detail.hostLabel}</span>
                    {!!detail.networks?.length && (
                      <span className="text-ink-3">({detail.networks[0]})</span>
                    )}
                    {onFocusHost && hostTarget != null && <ExternalLink className="size-2.5" />}
                  </button>
                )}
                {detail.routeSessionId && (
                  <span className="inline-flex items-center gap-1 rounded border border-sky-500/30 bg-sky-500/10 px-2 py-1 font-mono text-sky-700 dark:text-sky-300">
                    <Cable className="size-3" />
                    隧道 #{detail.routeSessionId}
                  </span>
                )}
                {detail.caseId && onFocusCase && (
                  <button
                    type="button"
                    onClick={() => onFocusCase(detail.caseId!)}
                    className="inline-flex items-center gap-1 rounded border border-accent/30 bg-accent-soft px-2 py-1 font-mono text-accent hover:underline"
                  >
                    <span>Case #{detail.caseId}</span>
                    <ExternalLink className="size-2.5" />
                  </button>
                )}
                {detail.actionTimestamp && (
                  <span className="inline-flex items-center gap-1 text-ink-3 font-mono">
                    <Clock className="size-3" />
                    {fmtTime(detail.actionTimestamp)}
                  </span>
                )}
              </div>
            )}

            {detail.brokenReason && (
              <div className="text-xs text-danger bg-danger/10 p-2.5 rounded border border-danger/20 break-words">
                {detail.brokenReason}
              </div>
            )}

            {detail.outputCapability && (
              <div className="rounded-lg border border-accent/25 bg-accent-soft/40 p-2.5 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-accent text-[11px]">
                  <Zap className="size-3.5" />
                  <span>产出能力</span>
                  {detail.outputCapabilityType && (
                    <span className="rounded bg-surface px-1.5 py-0.5 font-mono text-[10px] border border-accent/25">
                      {detail.outputCapabilityType}
                    </span>
                  )}
                </div>
                <div className="text-ink-2 leading-relaxed break-words">
                  {detail.outputCapability}
                </div>
              </div>
            )}

            {detail.preconditions && detail.preconditions.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <div className="text-ink-3 text-[11px] font-medium">前置依赖:</div>
                <div className="space-y-1">
                  {detail.preconditions.map((pre, idx) => (
                    <div
                      key={idx}
                      className="rounded border border-line bg-canvas px-2.5 py-1.5 text-[11px] text-ink-2"
                    >
                      <span className="font-mono font-semibold text-accent mr-1.5">
                        {pre.fromStageIndex ? `Stage ${pre.fromStageIndex}` : "外部前置"}
                      </span>
                      <span>{pre.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {detail.attributes && detail.attributes.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-line">
                {detail.attributes.map((attr, idx) => (
                  <div key={idx} className="space-y-1">
                    <div className="text-ink-3 text-[11px] font-medium">{attr.label}:</div>
                    <div className="text-ink-2 bg-canvas p-2.5 rounded border border-line break-words text-[11.5px] leading-relaxed">
                      {attr.value}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {detail.payload && (
              <div className="pt-2 border-t border-line space-y-1.5 pb-2">
                <div className="text-ink-3 text-[11px] font-medium">触发动作 / 利用过程:</div>
                <HumanActionView action={detail.payload} />
              </div>
            )}
          </div>
    </div>
  );
}
